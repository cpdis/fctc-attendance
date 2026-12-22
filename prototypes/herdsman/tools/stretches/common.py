"""What every stretch shares: the way out of the door, the clock, and names for paving and trees."""

# From the warehouse door to the lake path, as Colin drew it: down the lane, across Pearson Way, over Jon Sanders Drive.
APPROACH = [(-942.4, -766), (-942.4, -756), (-942.3, -746), (-940.6, -736), (-933, -726.5), (-919, -718.5), (-906, -711),
            (-899.5, -701), (-896.6, -688), (-894.6, -672), (-892.6, -655), (-891.4, -639), (-893.6, -622), (-901, -609.5)]
# Where the approach meets the Cup track, and how far that is from the door.
JOIN, WALK = 66, 186


def lap_at(cup_s):
    """Metres run since the door."""
    return cup_s - JOIN + WALK


def clock(metres):
    """Minutes past midnight. Away at half past five and a bit, 6:11 per km, at the timber bridge by 6:12."""
    return 332.5 + metres / 1000 * 6.182


ASPHALT, RED, CONCRETE, SAND, BARK = 0, 64, 128, 192, 255
PAPERBARK, GUM, ROUND = 0, 1, 2
