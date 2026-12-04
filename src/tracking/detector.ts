import type { FaceDetector } from '@mediapipe/tasks-vision';
import type { Face, Rect } from './geometry';
import {FULL_FRAME,SEARCH_REGIONS,projectFace,regionAroundFace} from './regions';

export class LocalFaceDetector {
  private detector: FaceDetector | null = null;
  private sample: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private focus: Rect | null = null;
  private searchIndex = 0;
  private frame = 0;
  private lastTimestamp = -1;
  private view = 'full frame';
  async load(): Promise<void> {
    const { FilesetResolver, FaceDetector } = await import('@mediapipe/tasks-vision');
    const base = new URL(import.meta.env.BASE_URL, document.baseURI);
    const files = await FilesetResolver.forVisionTasks(new URL('wasm', base).href);
    this.detector = await FaceDetector.createFromOptions(files, {
      baseOptions: {modelAssetPath:new URL('models/blaze_face_short_range.tflite',base).href,delegate:'CPU'},
      runningMode:'VIDEO',minDetectionConfidence:0.5,minSuppressionThreshold:0.3,
    });
  }
  detect(video: HTMLVideoElement, timestamp: number): Face[] {
    if (!this.detector || !video.videoWidth || !video.videoHeight) return [];
    const width=Math.min(320,video.videoWidth);
    const height=Math.max(1,Math.round(width*video.videoHeight/video.videoWidth));
    if (!this.sample) {
      this.sample=document.createElement('canvas');
      this.context=this.sample.getContext('2d',{alpha:false,willReadFrequently:true});
    }
    if (!this.context) throw new Error('Cannot prepare a detection frame.');
    if (this.sample.width!==width || this.sample.height!==height) {
      this.sample.width=width;this.sample.height=height;
    }
    const previousFocus=this.focus;
    const run=(region:Rect):Face[]=>{
      this.context!.drawImage(video,region.x*video.videoWidth,region.y*video.videoHeight,
        region.width*video.videoWidth,region.height*video.videoHeight,0,0,width,height);
      this.lastTimestamp=Math.max(timestamp,this.lastTimestamp+1);
      return this.detector!.detectForVideo(this.sample!,this.lastTimestamp).detections.flatMap(detection=>{
        const box=detection.boundingBox;if(!box)return [];
        return [projectFace({x:box.originX/width,y:box.originY/height,width:box.width/width,height:box.height/height,
          confidence:detection.categories[0]?.score??0},region)];
      });
    };
    const accept=(faces:Face[],view:string):Face[]=>{
      this.focus=faces.length===1?regionAroundFace(faces[0]!):null;
      this.view=view;return faces;
    };
    this.frame++;
    // Periodically inspect the whole frame so a nearby second player still pauses control.
    if (previousFocus && this.frame%5!==0) {
      const tracked=run(previousFocus);
      if (tracked.length) return accept(tracked,'tracking zoom');
    }
    const full=run(FULL_FRAME);
    if (full.length) return accept(full,'full frame');
    if (previousFocus && this.frame%5===0) {
      const tracked=run(previousFocus);
      if (tracked.length) return accept(tracked,'tracking zoom');
    }
    this.focus=null;
    // At most two search crops per camera frame; no long blocking full-grid scan.
    for(let i=0;i<2;i++) {
      const region=SEARCH_REGIONS[this.searchIndex++%SEARCH_REGIONS.length]!;
      const found=run(region);
      if(found.length)return accept(found,'distance search');
    }
    this.view='distance search';return [];
  }
  get inputSize(): string {return this.sample?this.sample.width+' × '+this.sample.height+' · '+this.view:'—';}
  close(): void {
    this.detector?.close();this.detector=null;
    if(this.sample){this.sample.width=1;this.sample.height=1;}
    this.sample=null;this.context=null;this.focus=null;this.frame=0;this.searchIndex=0;this.lastTimestamp=-1;
  }
}
