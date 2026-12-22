"""What every stretch shares: the way out of the door, the clock, and names for paving and trees."""

# From the warehouse door to the lake path, as Colin drew it: down the lane, across Pearson Way, over Jon Sanders Drive.
APPROACH = [(-942.5, -766), (-941.3, -760), (-940.9, -750), (-941, -740), (-940.4, -733), (-936.5, -725), (-930.4, -718.4), (-924.8, -711.2),
            (-921.2, -703.6), (-916.9, -697), (-910.9, -689.2), (-904, -681), (-898.5, -672.5), (-895, -663), (-892, -650), (-890.3, -638), (-890.8, -625),
            (-896, -613), (-902.6, -604)]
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
