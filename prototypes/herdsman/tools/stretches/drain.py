"""Between Floreat Lake and the reeds, beside the main drain. Checked against Street View and photographs of the drain."""
from .common import GUM

PLACE = dict(
    centre=(-1010, 240), run=(1000, 1236), wide=1.55, drain=(5.9, 'Herdsman Main Drain'), rough=1, green=.28,
    long=(1.5, 3.4), mow=True, straw=.62, gold=.75,
    mix=(.3, .1), sun=(97.6, .62),
    plant=[(-1077, 111, 8.2, GUM)],
    birds=[('swamphen', 34, 3.4), ('ibis', 131, 4.4, 5), ('duck', 60, -9, 3), ('swans', 128, 26), ('pelican', 185, 34, 2), ('coot', 158, 11, 5), ('egret', 200, 5.2)],
    signs=[(95, 1), (141, -1), (187, 1), (233, 1), (279, -1)])
