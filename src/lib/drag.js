// Drag foundation: Draggable + InertiaPlugin, registered on the shared GSAP
// instance. Kept out of motion.js so pages that never drag don't ship them.
import { gsap } from 'gsap'
import { Draggable } from 'gsap/Draggable'
import { InertiaPlugin } from 'gsap/InertiaPlugin'

gsap.registerPlugin(Draggable, InertiaPlugin)

export { gsap, Draggable, InertiaPlugin }
