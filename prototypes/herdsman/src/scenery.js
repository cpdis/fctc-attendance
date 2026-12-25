// The sky. It ends a little below the horizon, for there is always land or water under that, and nobody should pay for a sky behind it.
import * as THREE from 'three'
import {material, OUT} from './light.js'

export function sky(scene, mirror) {
  const g = new THREE.SphereGeometry(900, 40, 13, 0, Math.PI * 2, 0, Math.PI / 2 + .05), m = new THREE.Mesh(g, material({
    side: THREE.DoubleSide, depthWrite: false, vertex: 'out vec3 vP;void main(){vP=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragment: /* glsl */`in vec3 vP;void main(){vec3 d=normalize(vP);if(d.y<-.02&&clipY>-50.)discard;vec3 col=skyBase(d);
      // High, thin cloud catches the light first.
      float h=max(d.y,.02);vec2 p=d.xz/(h+.16);float c=fbm(p*vec2(.9,2.6)+vec2(time*.002,3.)),e=fbm(p*vec2(2.7,7.)+9.);float k=smoothstep(.47,.80,c*.72+e*.34)*smoothstep(.02,.16,d.y);
      float mu=max(dot(d,sun),0.);col=mix(col,cloud+glow*(.35*pow(mu,3.))+vec3(.22,.08,.05)*cloud.b*1.111*exp(-h*4.),k*.62);
      col+=sunCol*(smoothstep(.99990,.99996,dot(d,sun))*7.+pow(mu,900.)*.9);
      outColor=vec4(film(col)+(hash1(gl_FragCoord.xy)-.5)*.01,1.);}`
  })); m.renderOrder = 10; m.frustumCulled = false; m.layers.enable(mirror); scene.add(m)
}
