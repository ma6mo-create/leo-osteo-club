import * as T from 'three';
import {makeFloor} from './surface.mjs';
// Run once per room format/sky. Everything through bloom stays in linear HDR.
export function shade(renderer,maps,span,clouds,artWidth,w,h){
 const {room,cam,dispose}=makeFloor(renderer,maps,span,clouds,artWidth);
 const hdr=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h)});
 const result=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
 const saved=renderer.getRenderTarget();
 renderer.setRenderTarget(hdr);renderer.render(room,cam);
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{light:{value:hdr.texture},zMap:{value:hdr.depthTexture},
            pixel:{value:new T.Vector2(1/w,1/h)},invP:{value:cam.projectionMatrixInverse},
            toneMappingExposure:{value:renderer.toneMappingExposure}},
  vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
    #include <tonemapping_pars_fragment>
    varying vec2 v;
    uniform sampler2D light,zMap;
    uniform vec2 pixel;
    uniform mat4 invP;
    vec3 viewPos(vec2 uv) {
      vec4 pt=invP*vec4(uv*2.-1.,texture2D(zMap,uv).r*2.-1.,1.);
      return pt.xyz/pt.w;
    }
    void main(){
      vec3 p=viewPos(v), c=texture2D(light,v).rgb;
      // Normal from the floor plane in an off-axis, level camera. Depth includes
      // the displaced clay and furniture feet. Skip self-shadow at grazing bias.
      float occl=0.;
      vec3 glow=vec3(0.);
      vec2 dir=vec2(.92388,.38268);
      for(int i=0;i<20;i++){
        float t=(float(i)+.5)/20.;
        vec2 stepUV=dir*pixel;
        vec3 delta=viewPos(clamp(v+stepUV*(1.4+38.*t*t)/(-p.z*.46),pixel,1.-pixel))-p;
        float len=length(delta);
        occl+=clamp((delta.y-.0015)/max(.0001,len),0.,1.)*(1.-smoothstep(.025,.138,len));
        vec3 l=texture2D(light,v+stepUV*vec2(1.7+16.*t)).rgb;
        glow+=min(l,vec3(3.5))*smoothstep(.6,1.68,dot(l,vec3(.2126,.7152,.0722)));
        dir=mat2(-.737369,.675490,-.675490,-.737369)*dir;
      }
      c*=1.-min(.36,occl*.053);
      c+=glow*(.052/20.);
      gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(c),1.));
    }
  `,
  toneMapped:false,depthTest:false,depthWrite:false
 }));
 quad.frustumCulled=false;
 const output=new T.Scene();output.add(quad);
 renderer.setRenderTarget(result);renderer.render(output,new T.Camera());
 const px=new Uint8Array(w*h*4);
 renderer.readRenderTargetPixels(result,0,0,w,h,px);
 renderer.setRenderTarget(saved);
 result.dispose();hdr.dispose();quad.material.dispose();quad.geometry.dispose();dispose();
 return px;
}
