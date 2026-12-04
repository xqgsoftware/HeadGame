import {afterEach,describe,expect,it,vi} from 'vitest';
import {CameraSession,cameraError} from '../src/camera/camera';

afterEach(() => vi.unstubAllGlobals());
function setup(getUserMedia: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('window',{isSecureContext:true});
  vi.stubGlobal('navigator',{mediaDevices:{getUserMedia}});
  const video={pause:vi.fn(),play:vi.fn().mockResolvedValue(undefined),srcObject:null} as unknown as HTMLVideoElement;
  return {video,camera:new CameraSession(video,vi.fn())};
}
function fakeStream() {
  const track={stop:vi.fn(),addEventListener:vi.fn(),readyState:'live',getSettings:()=>({deviceId:'cam-1'})};
  const stream={getTracks:()=>[track],getVideoTracks:()=>[track]} as unknown as MediaStream;
  return {stream,track};
}
describe('camera lifecycle', () => {
  it('only requests video, with ideal resolution and the selected camera', async () => {
    const {stream}=fakeStream(); const request=vi.fn().mockResolvedValue(stream);
    const {camera,video}=setup(request);
    expect(request).not.toHaveBeenCalled();
    expect(await camera.start('cam-1','720')).toBe(true);
    expect(request).toHaveBeenCalledWith({audio:false,video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30},deviceId:{exact:'cam-1'}}});
    expect(video.srcObject).toBe(stream); expect(camera.active).toBe(true);
    camera.stop();
  });
  it('stops a stream granted after the user has cancelled permission', async () => {
    const {stream,track}=fakeStream(); let grant!:(stream:MediaStream)=>void;
    const request=vi.fn().mockImplementation(()=>new Promise(resolve=>{grant=resolve;}));
    const {camera,video}=setup(request);
    const pending=camera.start('','480'); camera.stop(); grant(stream);
    expect(await pending).toBe(false); expect(track.stop).toHaveBeenCalledOnce();
    expect(video.srcObject).toBeNull(); expect(camera.active).toBe(false);
  });
  it('releases all tracks and the video reference when stopped', async () => {
    const {stream,track}=fakeStream();
    const {camera,video}=setup(vi.fn().mockResolvedValue(stream));
    await camera.start('','480'); camera.stop();
    expect(track.stop).toHaveBeenCalledOnce(); expect(video.srcObject).toBeNull();
    expect(camera.active).toBe(false);
  });
  it('releases a camera if video playback fails', async () => {
    const {stream,track}=fakeStream();
    const {camera,video}=setup(vi.fn().mockResolvedValue(stream));
    vi.mocked(video.play).mockRejectedValue(new Error('Cannot play'));
    await expect(camera.start('','480')).rejects.toThrow('Cannot play');
    expect(track.stop).toHaveBeenCalledOnce(); expect(video.srcObject).toBeNull();
  });
  it.each([['NotAllowedError','denied'],['NotFoundError','No camera'],['NotReadableError','other apps'],['OverconstrainedError','resolution']])('explains %s', (name,message) => {
    expect(cameraError(new DOMException('test',name))).toContain(message);
  });
});

it('ignores a delayed ended event from a previously selected camera', async () => {
  const first=fakeStream(), second=fakeStream();
  const request=vi.fn().mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream);
  vi.stubGlobal('window',{isSecureContext:true});
  vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:request}});
  const video={pause:vi.fn(),play:vi.fn().mockResolvedValue(undefined),srcObject:null} as unknown as HTMLVideoElement;
  const ended=vi.fn(), camera=new CameraSession(video,ended);
  await camera.start('cam-1','480');
  const oldListener=first.track.addEventListener.mock.calls[0]![1] as unknown as ()=>void;
  await camera.start('cam-2','480');
  oldListener(); expect(ended).not.toHaveBeenCalled();
  const newListener=second.track.addEventListener.mock.calls[0]![1] as unknown as ()=>void;
  newListener(); expect(ended).toHaveBeenCalledOnce(); camera.stop();
});