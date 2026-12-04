import { Presentation } from '../render/presentation';
import { GameAudio } from '../audio/game-audio';
import { text } from './text';
import { POWER_INFO } from '../game/powerups';
import type { GameMode } from '../game/breaker';
import { BreakerGame } from '../game/breaker';
import { SimulationClock } from '../game/clock';
import { markup } from './view';
import { FrameLimiter } from '../render/frame-limiter';
import { boardForCamera, createViewport, DEFAULT_BOARD } from '../render/viewport';
import type { BoardSize } from '../render/viewport';
import { drawPreview } from '../render/preview';
import { drawTrackingScene } from '../render/tracking-scene';
import { CameraSession, cameraError } from '../camera/camera';
import { LocalFaceDetector } from '../tracking/detector';
import { DetectionScheduler } from '../tracking/frame-scheduler';
import { assistedPoint, calibrationHint, headPoint } from '../tracking/geometry';
import type { Face, Point } from '../tracking/geometry';
import { MotionThreshold } from '../tracking/motion-threshold';
import { Presence } from '../tracking/presence';
import type { PaddleInput } from '../input/control';

type Phase = 'welcome' | 'loading' | 'calibration' | 'live';
export function mountApp(root: HTMLElement): void {
  root.innerHTML = markup;
  const el = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const canvas = el<HTMLCanvasElement>('canvas');
  const video = el<HTMLVideoElement>('video');
  const arena = el('#arena');
  const ctx = canvas.getContext('2d');
  if (!ctx) { el('#app-status').textContent = text.noCanvas; return; }
  const context = ctx;
  const welcome = el('.welcome-card'), banner = el('.tracking-banner'), debug = el('.debug');
  const cameraSelect = el<HTMLSelectElement>('#camera-select'), resolution = el<HTMLSelectElement>('#resolution');
  const thresholdSlider = el<HTMLInputElement>('#threshold'), widthSlider = el<HTMLInputElement>('#paddle-width'), sensitivitySlider = el<HTMLInputElement>('#sensitivity');
  const seated = el<HTMLInputElement>('#seated'), debugToggle = el<HTMLInputElement>('#debug-toggle');
  const pause = el<HTMLButtonElement>('#pause');
  const fullscreen = el<HTMLButtonElement>('.fullscreen-button');

  let phase: Phase = 'welcome', source: 'head' | 'mouse' = 'head';
  let session = 0, detector: LocalFaceDetector | null = null;
  let latestFace: Face | null = null, rawPoint: Point | null = null, point: Point | null = null;
  let anchor: Point = {x:480,y:350}, faceCount = 0, hint = '', manuallyPaused = false;
  let game: BreakerGame | null = null;
  const simulationClock = new SimulationClock();
  const presentation=new Presentation(),audio=new GameAudio();
  let physicsCount = 0, physicsHz = 0;
  let trackingFramePending = false;
  let frameId = 0, running = false, lastVideoTime = -1, lastFreshFrame = 0;
  let detectionMs = 0, frameMs = 0, detectCount = 0, renderCount = 0, detectHz = 0, renderHz = 0;
  let metricStart = performance.now(), lastUi = 0;
  let board: BoardSize = { ...DEFAULT_BOARD };
  let viewport = createViewport(960, 540, window.devicePixelRatio, board);
  const motion = new MotionThreshold(), presence = new Presence(), limiter = new FrameLimiter();
  const camera = new CameraSession(video, () => { stopSession(); showError(text.ended); });
  const input: PaddleInput = {source:'head',position:anchor,active:false,width:136};
  const detectionScheduler = new DetectionScheduler(video, detect);

  function startOrResumeGame(): void {
    if(!game)game=new BreakerGame(board,input,el<HTMLSelectElement>('#game-mode').value as GameMode);
    else game.syncPaddle(input);
    simulationClock.reset();
  }
  function syncPlayback(): boolean {
    const active=!!game && phase==='live' && input.active && !manuallyPaused && !document.hidden;
    audio.setActive(active);
    audio.setMusicPlaying(active&&!!game&&(game.state==='playing'||game.state==='serve'));
    arena.dataset.paused=String(!active);
    return active;
  }
  function updateMediaUi(): void {
    el('#sound-toggle').textContent=audio.enabled?'Sound on':'Sound off';
    el('#sound-toggle').setAttribute('aria-pressed',String(audio.enabled));
    el('#sound-toggle').title=audio.enabled?'Mute all audio':'Enable audio';
    el('#effects-volume-value').textContent=Math.round(audio.effectsVolume*100)+'%';
    el('#music-volume-value').textContent=Math.round(audio.musicVolume*100)+'%';
    el('#audio-status').textContent=!audio.enabled?'All audio muted.':audio.problem||'Original synthesized audio. Starts with your game; pauses with gameplay.';
    el('.shell').dataset.reduced=String(presentation.reduced);
    canvas.dataset.audioState=audio.state;canvas.dataset.audioActive=String(audio.active);
    canvas.dataset.audioVoices=String(audio.voiceCount);
    canvas.dataset.particles=String(presentation.particles.length);canvas.dataset.popups=String(presentation.popups.length);
    canvas.dataset.reducedMotion=String(presentation.reduced);
  }
  function advanceGame(now:number): void {
    const active=syncPlayback();
    if(game && !active)game.syncPaddle(input);
    physicsCount+=simulationClock.advance(now,active,dt=>{
      if(!game)return;game.step(dt,input);
      const events=game.drainEvents();presentation.accept(events);audio.consume(events);presentation.step(dt,game);
    });
    syncPlayback();audio.tick();
  }
  function syncGameData(): void {
    canvas.dataset.gameState=game?.state??'none';
    canvas.dataset.ballX=game?.ball.x.toFixed(3)??'';canvas.dataset.ballY=game?.ball.y.toFixed(3)??'';
    canvas.dataset.ballVx=game?.ball.vx.toFixed(3)??'';canvas.dataset.ballVy=game?.ball.vy.toFixed(3)??'';
    canvas.dataset.bricks=game?String(game.remaining):'';canvas.dataset.returns=game?String(game.returns):'';
    canvas.dataset.misses=game?String(game.misses):'';
    canvas.dataset.score=String(game?.score??0);canvas.dataset.lives=String(game?.lives??3);
    canvas.dataset.level=String(game?.level??1);canvas.dataset.balls=String(game?.balls.length??0);
    canvas.dataset.timeLeft=game?.timeLeft.toFixed(3)??'';canvas.dataset.gameMode=game?.mode??'';
    canvas.dataset.paddleWidth=String(game?.paddle.width??input.width);
    canvas.dataset.effects=game?JSON.stringify(game.effects):'';
  }
  function updateGameUi(): void {
    const live=!!game && phase==='live';
    el('#game-hud').hidden=!live;el('#effect-status').hidden=!live;
    el('#score').textContent='SCORE '+(game?.score??0).toLocaleString('en-US');
    el('#lives').textContent=game?.mode==='challenge'?'UNLIMITED TRIES':'LIVES '+(game?.lives??3);
    el('#level').textContent='LEVEL '+(game?.level??1);
    el('#time-left').hidden=game?.mode!=='challenge';
    el('#time-left').textContent='TIME '+Math.ceil(game?.timeLeft??60)+'s';
    el('#bricks-left').textContent='BRICKS '+(game?.remaining??21);
    el('#returns').textContent='RETURNS '+(game?.returns??0);
    el('#combo').textContent='COMBO ×'+Math.max(1,game?.combo??0);
    el('#combo').dataset.tier=(game?.combo??0)>=3?'hot':'normal';
    arena.dataset.round=game?.state??'none';
    const overlay=el('#round-banner');
    overlay.hidden=!live || !input.active || manuallyPaused || game?.state==='playing';
    if(game){
      const seconds=Math.max(1,Math.ceil(game.countdown));
      const terminal=game.state==='gameover'||game.state==='finished';
      el('#round-title').textContent=game.state==='won'?'Level '+game.level+' clear!':
        game.state==='gameover'?'Game over':game.state==='finished'?'Time’s up!':String(seconds);
      el('#round-description').textContent=terminal?'Score '+game.score.toLocaleString('en-US')+' · New game in '+seconds+'s':
        game.state==='won'?'Next level in '+seconds+'s · +'+(500*game.level)+' points':
        game.misses?'Another try. Catch the ball on top of your paddle.':'Level '+game.level+' · Catch the ball on top of your paddle.';
      const effects=game.effects,labels:string[]=[];
      if(effects.size)labels.push(POWER_INFO[effects.size].label+' '+Math.ceil(effects.sizeTime)+'s');
      for(const type of ['slow','fireball','barrier'] as const)if(effects[type]>0)labels.push(POWER_INFO[type].label+' '+Math.ceil(effects[type])+'s');
      if(game.balls.length>1)labels.push(game.balls.length+' balls');
      el('#active-effects').textContent=labels.join(' · ');
      el('#bonus-notice').textContent=game.noticeTime>0?'Collected: '+game.notice:'';
    }else {el('#active-effects').textContent='';el('#bonus-notice').textContent='';}
    syncGameData();
  }
  function showError(message: string): void { el('#app-status').textContent = message; }
  function resetTracking(): void {
    presence.reset(); motion.reset(); latestFace = null; rawPoint = null; point = null;
    faceCount = 0; hint = ''; input.active = false;
    lastVideoTime = -1; lastFreshFrame = performance.now();
  }
  function updateUi(): void {
    syncPlayback();updateMediaUi();
    welcome.hidden = phase !== 'welcome';
    el('#restart').hidden = phase !== 'live' || !game;
    updateGameUi();
    el<HTMLButtonElement>('#enable-camera').disabled = phase === 'loading';
    cameraSelect.disabled = resolution.disabled = phase === 'loading';
    el('#stop').hidden = phase === 'welcome';
    el('#recalibrate').hidden = phase !== 'live' || source !== 'head';
    pause.hidden = phase !== 'live';
    pause.textContent = manuallyPaused ? text.resume : text.pause;
    arena.dataset.phase = phase;
    canvas.dataset.faceHeight = latestFace?.height.toFixed(5) ?? '';
    canvas.dataset.boardWidth = String(board.width);
    canvas.dataset.boardHeight = String(board.height);
    canvas.dataset.trackingState = presence.state;
    canvas.dataset.inputActive = String(input.active);
    canvas.dataset.paddleX = point?.x.toFixed(2) ?? '';
    canvas.dataset.paddleY = point?.y.toFixed(2) ?? '';
    el('#session-title').textContent = phase === 'calibration' ? text.calibration : phase === 'live' ? text.live : phase === 'loading' ? 'Starting your camera' : text.welcomeTitle;
    el('#session-description').textContent = phase === 'calibration' ? text.calibrationBody : phase === 'live' ? (source === 'head' ? text.privacyOn + ' · ' + text.liveNote : text.mouseNote) : phase === 'loading' ? text.permission : text.privacyOff;
    let message = '';
    if (phase === 'loading') message = camera.active ? text.loading : text.permission;
    else if (phase !== 'welcome') {
      if (manuallyPaused) message = text.paused;
      else if (source === 'head') {
        if (hint && presence.state !== 'grace') message = phase === 'live' ? 'Tracking paused. ' + hint : hint;
        else if (presence.state === 'recovering') message = (phase === 'calibration' ? text.autoStart : text.recovering) + ' · ' + Math.ceil(presence.remaining / 1000);
        else if (presence.state === 'lost' || presence.state === 'searching') message = text.lost;
        else if (phase === 'calibration') message = text.ready;
      }
    }
    banner.hidden = !message;
    if (banner.textContent !== message) banner.textContent = message;
    debug.hidden = !debugToggle.checked;
    debug.textContent = [
      'Render: ' + renderHz.toFixed(1) + ' FPS (cap 30)',
      'Detection: ' + detectHz.toFixed(1) + ' Hz · ' + detectionMs.toFixed(1) + ' ms',
      'Physics: ' + physicsHz.toFixed(1) + ' Hz',
      'Frame draw: ' + frameMs.toFixed(1) + ' ms',
      'Camera: ' + (camera.active ? video.videoWidth + ' × ' + video.videoHeight : 'off'),
      'Playfield: ' + board.width + ' × ' + board.height.toFixed(1),
      'Confidence: ' + (latestFace ? (latestFace.confidence * 100).toFixed(1) + '%' : '—'),
      'Paddle: ' + (point ? point.x.toFixed(1) + ', ' + point.y.toFixed(1) : '—'),
      'State: ' + (manuallyPaused ? 'manual pause' : presence.state) + ' · ' + source,
      'Analysis: ' + (detector?.inputSize ?? '—'),
      'Detector: CPU / local WASM',
      'FX: '+presentation.particles.length+'/120 particles · '+presentation.popups.length+'/16 popups',
      'Audio: '+audio.state+' · '+audio.voiceCount+'/24 voices',
    ].join('\n');
  }
  function setPoint(raw: Point): void {
    point = motion.update(assistedPoint(raw, anchor, phase === 'calibration' ? 1 : Number(sensitivitySlider.value), game?.effectiveWidth(Number(widthSlider.value))??Number(widthSlider.value), board), Number(thresholdSlider.value));
    input.position = point; input.width = Number(widthSlider.value);
  }
  function stopSession(): void {
    session++; game = null; simulationClock.reset();presentation.reset();audio.stop();
    detectionScheduler.cancel();
    camera.stop();
    detector?.close(); detector = null;
    phase = 'welcome'; source = 'head'; manuallyPaused = false;
    configureBoard(DEFAULT_BOARD, false);
    resetTracking(); detectionMs = detectHz = 0;
    updateUi();
  }
  async function refreshCameras(): Promise<void> {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const current = camera.deviceId || cameraSelect.value;
      const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput');
      cameraSelect.replaceChildren(new Option('Default camera', ''));
      cameras.forEach((device, index) => cameraSelect.add(new Option(device.label || 'Camera ' + (index + 1), device.deviceId)));
      if ([...cameraSelect.options].some(option => option.value === current)) cameraSelect.value = current;
    } catch { /* Camera labels may be unavailable before permission. The default still works. */ }
  }
  async function beginCamera(): Promise<void> {
    const device = cameraSelect.value, requestedResolution = resolution.value;
    stopSession(); showError('');
    const currentSession = session;
    phase = 'loading'; updateUi();void audio.unlock().then(updateMediaUi);
    try {
      if (!await camera.start(device, requestedResolution) || currentSession !== session) return;
    } catch (error) {
      if (currentSession !== session) return;
      stopSession();
      showError(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia ? 'Camera access needs HTTPS or localhost and a browser that supports webcams.' : cameraError(error));
      return;
    }
    configureBoard(boardForCamera(video.videoWidth, video.videoHeight), true);
    void refreshCameras();
    updateUi();
    const candidate = new LocalFaceDetector();
    try {
      await candidate.load();
      if (currentSession !== session) { candidate.close(); return; }
      detector = candidate;
      phase = 'calibration'; resetTracking(); updateUi(); scheduleDetection();
    } catch {
      candidate.close();
      if (currentSession === session) { stopSession(); showError(text.detectorError); }
    }
  }
  function scheduleDetection(): void {
    if (!document.hidden && detector && camera.active) detectionScheduler.schedule();
    else detectionScheduler.cancel();
  }
  function detect(): void {
    if (document.hidden || !detector || !camera.active) return;
    const now = performance.now();
    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime; lastFreshFrame = now;
      try {
        const start = performance.now();
        const faces = detector.detect(video, now);
        detectionMs = performance.now() - start; detectCount++; trackingFramePending = true;
        faceCount = faces.length; latestFace = faces.length === 1 ? faces[0]! : null;
        rawPoint = latestFace ? headPoint(latestFace, video.videoWidth, video.videoHeight) : null;
        hint = calibrationHint(latestFace, rawPoint, faceCount, board);
        if (phase === 'live' && latestFace && rawPoint && faceCount === 1) hint = '';
        if (faceCount > 1) presence.reset();
        const valid = !!latestFace && !!rawPoint && !hint;
        presence.update(valid, now);
        if (rawPoint && valid) setPoint(rawPoint);
        if (phase === 'calibration' && valid && presence.state === 'ready') finishAutomaticSetup();
      } catch {
        stopSession(); showError(text.detectorError); return;
      }
    } else if (now - lastFreshFrame > 500) {
      const previousState = presence.state;
      presence.update(false, now); hint = 'Camera frames stopped. Check the camera connection.';
      if (previousState !== presence.state) trackingFramePending = true;
    }
    input.active = phase === 'live' && presence.active && !manuallyPaused;
    presentIfDue(performance.now());
    scheduleDetection();
  }
  function paint(): void {
    const start = performance.now();
    if (phase === 'welcome') drawPreview(context, viewport);
    else drawTrackingScene(context, viewport, {
      presentation, game, board, video: camera.active ? video : null, point, face: latestFace,
      paddleWidth: Number(widthSlider.value), active: input.active || (phase === 'calibration' && presence.state === 'ready'),
      calibration: phase === 'calibration', debug: debugToggle.checked,
    });
    syncGameData();
    frameMs = performance.now() - start; trackingFramePending = false;
  }
  function presentIfDue(now: number): void {
    if (!game && source === 'head' && detector && camera.active && !trackingFramePending) return;
    if (limiter.shouldRender(now)) { paint(); renderCount++; }
  }
  function frame(now: number): void {
    if (!running) return;
    if (source === 'head' && detector && camera.active && now - lastFreshFrame > 500) {
      const previousState = presence.state;
      presence.update(false,now); input.active = false; hint = 'Camera frames stopped. Check the camera connection.';
      if (previousState !== presence.state) trackingFramePending = true;
    }
    advanceGame(performance.now());
    presentIfDue(now);
    if (now - metricStart >= 1000) {
      renderHz = renderCount * 1000 / (now - metricStart); detectHz = detectCount * 1000 / (now - metricStart);
      physicsHz = physicsCount * 1000 / (now - metricStart); physicsCount = 0;
      renderCount = detectCount = 0; metricStart = now;
    }
    if (now - lastUi >= 150) { updateUi(); lastUi = now; }
    frameId = requestAnimationFrame(frame);
  }
  function stopRendering(): void { running = false; cancelAnimationFrame(frameId); limiter.reset(); simulationClock.reset(); }
  function startRendering(): void {
    if (running || document.hidden) return;
    running = true; metricStart = performance.now(); renderCount = detectCount = 0;
    frameId = requestAnimationFrame(frame);
  }
  function resizeCanvas(): void {
    const bounds = canvas.getBoundingClientRect();
    viewport = createViewport(bounds.width, bounds.height, window.devicePixelRatio, board);
    canvas.width = viewport.backingWidth; canvas.height = viewport.backingHeight;
    paint();
  }
  function configureBoard(size: BoardSize, cameraVisible: boolean): void {
    if (game && (game.board.width !== size.width || game.board.height !== size.height)) { game = null; simulationClock.reset(); }
    board = {...size};
    arena.dataset.camera = String(cameraVisible);
    arena.style.setProperty('--board-aspect', board.width + ' / ' + board.height);
    resizeCanvas();
  }
  new ResizeObserver(resizeCanvas).observe(canvas);
  video.addEventListener('resize', () => {
    if (!camera.active || !video.videoWidth || !video.videoHeight) return;
    const size = boardForCamera(video.videoWidth, video.videoHeight);
    if (size.width === board.width && size.height === board.height) return;
    configureBoard(size,true);
    if (detector) { phase = 'calibration'; resetTracking(); updateUi(); }
  });

  el('#enable-camera').addEventListener('click', () => void beginCamera());
  el('#restart').addEventListener('click',()=>{ if(!game)return;manuallyPaused=false;input.active=source==='mouse'||presence.active;presentation.reset();audio.reset();game.restart(input);simulationClock.reset();void audio.unlock().then(updateMediaUi);updateUi(); });
  el('#stop').addEventListener('click', () => { stopSession(); showError(''); });
  el('#mouse-mode').addEventListener('click', () => {
    stopSession(); showError(''); source = 'mouse'; phase = 'live';
    void audio.unlock().then(updateMediaUi);
    point = {x:480,y:410}; input.position = point; input.source = 'mouse'; input.active = true; startOrResumeGame(); updateUi();
  });
  function finishAutomaticSetup(): void {
    if (phase !== 'calibration' || document.hidden || !rawPoint || hint || faceCount !== 1 || presence.state !== 'ready') return;
    anchor = {...rawPoint}; motion.reset(); setPoint(rawPoint);
    phase = 'live'; input.source = 'head'; input.active = !manuallyPaused;
    startOrResumeGame(); updateUi();
  }
  el('#recalibrate').addEventListener('click', () => {
    phase = 'calibration'; resetTracking(); updateUi();
    void audio.unlock().then(updateMediaUi);
  });
  pause.addEventListener('click', () => {
    manuallyPaused = !manuallyPaused;
    input.active = !manuallyPaused && (source === 'mouse' || presence.active); updateUi();
  });
  cameraSelect.addEventListener('change', () => { if (camera.active) void beginCamera(); });
  resolution.addEventListener('change', () => { if (camera.active) void beginCamera(); });
  navigator.mediaDevices?.addEventListener('devicechange', () => void refreshCameras());
  canvas.addEventListener('pointermove', event => {
    if (source !== 'mouse' || phase !== 'live' || manuallyPaused) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * viewport.backingWidth / bounds.width;
    const y = (event.clientY - bounds.top) * viewport.backingHeight / bounds.height;
    const raw = {x:(x - viewport.offsetX) / viewport.scale,y:(y - viewport.offsetY) / viewport.scale};
    const width=game?.effectiveWidth(Number(widthSlider.value))??Number(widthSlider.value);
    point = {x:Math.max(width/2, Math.min(board.width-width/2,raw.x)),y:Math.max(6,Math.min(board.height-6,raw.y))};
    input.position = point; input.width = Number(widthSlider.value); updateUi();
  });
  function settingsChanged(): void {
    el('#threshold-value').textContent = thresholdSlider.value + ' px';
    el('#width-value').textContent = widthSlider.value + ' px';
    el('#sensitivity-value').textContent = Number(sensitivitySlider.value).toFixed(2) + '×';
    input.width = Number(widthSlider.value); motion.reset(); if (rawPoint) setPoint(rawPoint); updateUi();
  }
  [thresholdSlider,widthSlider,sensitivitySlider].forEach(slider => slider.addEventListener('input', settingsChanged));
  sensitivitySlider.addEventListener('input', () => { seated.checked = false; });
  seated.addEventListener('change', () => { sensitivitySlider.value = seated.checked ? '1.5' : '1'; settingsChanged(); });
  el('#sound-toggle').addEventListener('click',()=>{
    audio.setEnabled(!audio.enabled);if(audio.enabled)void audio.unlock().then(updateMediaUi);
    updateMediaUi();
  });
  const volumeChanged=():void=>{
    audio.setVolumes(Number(el<HTMLInputElement>('#effects-volume').value)/100,Number(el<HTMLInputElement>('#music-volume').value)/100);
    if(audio.enabled)void audio.unlock().then(updateMediaUi);
    updateMediaUi();
  };
  el('#effects-volume').addEventListener('input',volumeChanged);
  el('#music-volume').addEventListener('input',volumeChanged);
  const reduceMotion=el<HTMLInputElement>('#reduce-motion');
  const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
  let motionPreferenceEdited=false;
  const applyMotion=():void=>{presentation.setReduced(reduceMotion.checked);updateMediaUi();};
  reduceMotion.checked=motionQuery.matches;applyMotion();
  reduceMotion.addEventListener('change',()=>{motionPreferenceEdited=true;applyMotion();});
  motionQuery.addEventListener('change',()=>{if(!motionPreferenceEdited){reduceMotion.checked=motionQuery.matches;applyMotion();}});
  debugToggle.addEventListener('change', updateUi);
  if (!document.fullscreenEnabled) fullscreen.hidden = true;
  fullscreen.addEventListener('click', async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await arena.requestFullscreen(); }
    catch { showError(text.fullscreenError); }
  });
  document.addEventListener('fullscreenchange', () => { fullscreen.textContent = document.fullscreenElement ? text.exitFullscreen : text.fullscreen; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopRendering(); detectionScheduler.cancel(); presence.reset(); input.active = false;audio.setActive(false);arena.dataset.paused='true';
    } else { if (source === 'mouse') input.active = !manuallyPaused; startRendering(); scheduleDetection(); }
  });
  window.addEventListener('pagehide', () => { stopSession(); stopRendering(); });
  window.addEventListener('pageshow', startRendering);
  updateUi(); startRendering();
}
