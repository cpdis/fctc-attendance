// What people have built along each stretch. A set gets the stage and may give back things to spot and a way to move.
//   dress({here, shade, tex, forest, mirror, step}) → {targets: [{id, name, at, range, live}], update(t, dt, eye), lamps?, finale?}
// `here` holds what is seen, `shade` holds simple shapes that throw shadows, both in metres from the middle of the stretch.
import door from './door.js'
import hill from './hill.js'
import centre from './centre.js'
import home from './home.js'

export const SETS = {door, hill, centre, home}
