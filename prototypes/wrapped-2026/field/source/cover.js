import {cover} from './cover-grid.js'
const mix=(a,b,t)=>a+t*(b-a)
function read(x,z,k){
 const u=Math.min(34.999,Math.max(0,x/10+14)),v=Math.min(40.999,Math.max(0,z/10+13))
 const i=Math.floor(u),j=Math.floor(v)
 const along=row=>mix(cover[row][i][k],cover[row][i+1][k],u-i)
 return mix(along(j),along(j+1),v-j)
}
export const crownHeight=(x,z)=>read(x,z,0)
export const growth=(x,z)=>read(x,z,1)/10
