// A worker of its own for the birds' songs: each is a few seconds of samples, too much to work out between two pictures.
import {song} from './birds.js'
self.onmessage = ({data: [kind, seed]}) => { const a = song(kind, seed).slice(); self.postMessage([kind, a], [a.buffer]) }
