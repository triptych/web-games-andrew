#!/usr/bin/env python3
"""Joints for the puppets: cuts arms, heads, tails and necks out of art/pup/*.webp and writes art/rig/ and js/view/rig.js.

    python3 -I game-193/dev/art/rig.py RAW_DIR        (after export.py)

Six puppets hold something in front of themselves. For those the body comes from a second painting without it
(rig-bodies.png, rig-bodies-2.png: the sheet RAW/../rig sheet edited by nano-banana-2) and the held thing is what differs
between the two pictures. Also cuts the stage props and scenery flats. Polygons are in tenths of the puppet's own box.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from export import cut, fit, cells
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.normpath(os.path.join(HERE, '..', '..', 'art')); RAW = sys.argv[1] if len(sys.argv) > 1 else '.'
SHEET = ['hero-warrior', 'hero-healer', 'oye', 'killa', 'sunniva', 'shiori']
ell = lambda x, y, a, b: [(x + a * np.cos(t), y + b * np.sin(t)) for t in np.linspace(0, 6.28, 40)]
# name: [(part, kind, polygon, pivot, radius of body kept under the joint, z, polygon removed from the body or None = the same)]
R = {
    'hero-boy': [('head', 'head', [(2.6, 0), (6.5, 0), (6.5, 2.35), (5.6, 2.75), (4.4, 2.75), (3.4, 2.4), (2.6, 1.6)], (4.7, 2.55), .7, 1, None),
                 ('arm', 'arm', [(6.05, 3.75), (6.6, 3.6), (7.2, 3.4), (7.3, 0), (10, 0), (10, 8.98), (7.5, 8.98), (7.6, 5), (7.1, 4.6), (6.6, 4.9), (6.1, 4.8)], (6.4, 4.3), .5, 1, None)],
    'hero-disciple': [('head', 'head', [(2.4, 0), (6.3, 0), (6.3, 2.2), (5.5, 2.7), (4.3, 2.7), (3.4, 2.4), (2.4, 2.7)], (4.6, 2.55), .7, 1, None),
                      ('arm', 'arm', [(6.2, 3.9), (7, 3.3), (7.3, 0), (10, 0), (10, 9.05), (7.55, 9.05), (7.55, 7), (6.6, 6), (6.7, 4.9), (6, 4.7)], (6.4, 4.4), .5, 1, None)],
    'hero-master': [('head', 'head', [(3.4, 0), (6.8, 0), (6.8, 2.4), (5.9, 2.8), (4.6, 2.8), (4, 2.3), (3.4, 1.4)], (5.2, 2.6), .7, 1, None),
                    ('arm', 'arm', [(7.3, 3.3), (7.7, 2.9), (7.8, 0), (10, 0), (10, 9.05), (7.7, 9.05), (7.75, 4.6), (7.3, 4.2)], (7.4, 3.8), .5, 1, None)],
    'hero-warrior': [('head', 'head', [(1.6, 1.2), (3.5, .5), (7.1, .5), (7.1, 2.6), (6, 3), (4.6, 3), (3.4, 2.7), (1.8, 3.1)], (5.3, 2.8), .7, 1, None),
                     ('arm', 'arm', [(6.3, 4.3), (7.3, 3.7), (7.3, 0), (9.2, 0), (9.2, 3.2), (8.7, 4.4), (8.3, 9.9), (7.4, 9.9), (7.5, 4.9), (6.8, 5.1), (6.2, 5.1)], (6.5, 4.75), .45, 1, [(6.5, 4.2), (7.2, 2.9), (8.9, 2.9), (8.9, 4.5), (7.5, 4.95), (6.8, 5.1)])],
    'hero-healer': [('head', 'head', [(2, 0), (6.9, 0), (6.9, 2.6), (5.9, 2.9), (4.4, 2.9), (3.2, 2.9), (2.4, 2)], (4.9, 2.7), .8, 1, None),
                    ('arm', 'arm', [(6.9, 3.4), (7, 0), (10, 0), (10, 5.6), (8.3, 5.6), (8, 8.8), (7.1, 8.8), (7.2, 5), (6.9, 4.6)], (7.2, 4), .35, 1, [(7.2, 3.1), (8.5, 3.1), (8.5, 4.5), (7.2, 4.5)])],
    'mei': [('head', 'head', [(3.1, 0), (6.2, 0), (6.2, 1.9), (5.3, 2.15), (4.3, 2.2), (3.4, 1.6)], (4.6, 2), .6, 1, None),
            ('arm', 'arm', [(5.7, 3.3), (7, 2.9), (8.8, 2), (10, 2), (10, 5.1), (8.2, 5.1), (8.2, 3.6), (7.4, 3.6), (6.2, 4.15), (5.6, 3.95)], (6.2, 3.75), .85, 1, None)],
    'oye': [('head', 'head', [(2.7, 0), (5.4, 0), (5.4, 1.9), (4.6, 2.1), (3.4, 2), (2.7, 1.5)], (4, 1.85), .6, 1, None),
            ('arm', 'arm', [(5.9, 3.7), (7.1, 3.5), (7.2, 2.4), (10, 2.4), (10, 5.3), (7.8, 5.3), (7.4, 4.95), (3.1, 6), (3, 5.35), (5.7, 4.7), (5.7, 4.2)], (5.95, 4.2), .3, 1, [(6.15, 4.3), (7.9, 3.8), (7.9, 7), (6.6, 7), (6.2, 5.6)])],
    'killa': [('head', 'head', [(2.3, 0), (6.7, 0), (6.7, 1.9), (5.3, 2.3), (5, 2.6), (3.4, 2.6), (3, 2.2)], (4.3, 2.4), .7, 1, None),
              ('arm', 'arm', ell(7.52, 5.42, 2.48, 1.86), (6.4, 4.6), 0, 1, [])],
    'sunniva': [('head', 'head', [(2.9, 0), (7.4, 0), (7.4, 2), (5.6, 2), (4.6, 1.9), (3.3, 1.9)], (4.6, 1.85), .6, 1, None),
                ('arm', 'thrust', [(0, 7.1), (7.3, 1.75), (8.6, .6), (9.6, 0), (10, 0), (10, .6), (9.1, 1.9), (8, 2.2), (.6, 7.8), (0, 7.8)], (6.6, 2.9), 0, 1, [])],
    'idris': [('head', 'head', [(2.9, 0), (5.7, 0), (5.7, 1.5), (4.9, 1.9), (3.9, 1.9), (3, 1.4)], (4.3, 1.8), .6, 1, None),
              ('arm', 'arm', [(5, 2.1), (6.7, 1.9), (6.9, .8), (10, .8), (10, 5.7), (6.5, 5.7), (6.6, 4.4), (5.6, 3.9), (5.3, 3.3)], (5.35, 2.7), .55, 1, None)],
    'shiori': [('back', 'arm2', [(0, .9), (4.1, .9), (3.7, 3), (2.3, 4.5), (0, 4.5)], (3.6, 1.8), 0, -1, []),
               ('head', 'head', [(3.4, 0), (6.4, 0), (6.3, 2.2), (5.2, 2.6), (4.2, 2.7), (3, 3.4), (2.9, 2.8), (3.5, 1.8)], (4.9, 2.4), .7, 1, None),
               ('arm', 'arm', [(1.1, 4.5), (2.6, 4.6), (4.2, 5.8), (5.6, 5.6), (6.7, 4.3), (6.85, 1.9), (8.5, 2.4), (8.5, 3.4), (7.9, 4.7), (6.2, 6.7), (4.6, 7.1), (3, 6.4), (1.1, 5.4)], (6.6, 3.2), 0, 1, [])],
    'nian': [('tail', 'tail', [(6.2, .2), (10, .2), (10, 5.6), (8.4, 5.3), (8.1, 4.4), (8.2, 3.7), (6.2, 3.6)], (8.2, 4.6), .6, -1, None),
             ('head', 'maw', [(0, 0), (4.6, 0), (5.7, 1.3), (5.5, 3.6), (4.9, 4.2), (4, 5.3), (3.2, 6.6), (1.1, 6.6), (.9, 4.6), (0, 4.2)], (4.2, 4), 1.3, 1, [(0, 0), (4.6, 0), (5, 1.5), (3.5, 3.9), (2.5, 5.6), (1, 4.7), (0, 4.2)])],
    'leshy': [('head', 'head', [(2, 0), (7.9, 0), (7.6, 1.9), (6.2, 2.4), (6.2, 4.4), (5.6, 6.9), (4.8, 6.9), (4.3, 4.6), (4, 3.4), (2, 2.6)], (5.1, 3.4), .6, 1, [(2, 0), (7.9, 0), (7.6, 1.9), (6.2, 2.4), (5.8, 3), (4.4, 3), (2, 2.6)]),
              ('arm', 'arm', [(0, 1.4), (2.2, 1.4), (2.1, 4.6), (3.6, 4.9), (4.2, 5.1), (4.2, 6), (3.4, 6.1), (2.3, 5.8), (2.5, 9.8), (1.6, 9.8), (1.2, 5.6), (.5, 5.3), (0, 3)], (3.9, 5.4), .5, 1, None)],
    'ifrit': [('head', 'head', [(3.2, 0), (7.6, 0), (7.4, 1.8), (6.6, 2.3), (5.4, 3), (4.4, 2.3), (3.5, 1.8)], (5.4, 2.3), .8, 1, None)],
    'fenrir': [('tail', 'tail', [(7.6, 0), (10, 0), (10, 4.7), (8.2, 4.4), (7.7, 3.6)], (8.1, 3.9), .5, -1, None),
               ('head', 'maw', [(0, 1.5), (1.5, .3), (3, .5), (3.5, 1.9), (3.3, 3), (2.6, 4.5), (0, 4.8)], (3, 3), .9, 1, None)],
    'orochi': [('n1', 'neck', [(2, 0), (4.7, 0), (4.7, 1.6), (4.4, 2.2), (3.4, 2.2), (2, 2.1)], (4.1, 1.85), .4, 1, None), ('n2', 'neck', [(4.9, 0), (7.3, 0), (7.3, 1.8), (6.6, 1.7), (5.6, 1.9), (4.8, 2.1)], (5.2, 1.8), .4, 1, None),
               ('n3', 'neck', [(7, 1), (9.4, 1.3), (9.4, 2.4), (7.9, 2.4), (7.2, 2.2)], (7.3, 1.9), .35, 1, None), ('n4', 'neck', [(7.8, 2.45), (10, 2.7), (10, 4.2), (8.6, 4.2), (7.9, 3.2)], (8, 2.95), .35, 1, None),
               ('n5', 'neck', [(7.7, 4.3), (10, 4.8), (10, 6.2), (8.6, 6.2), (7.7, 5.2)], (7.9, 4.8), .35, 1, None), ('n6', 'neck', [(0, 2.5), (2.6, 1.6), (2.7, 3.2), (1.9, 3.35), (1.5, 4.2), (0, 4.2)], (2.4, 2.75), .35, 1, None),
               ('n7', 'neck', [(0, 4.6), (2.8, 3.4), (2.9, 4.4), (2.2, 5.1), (1.5, 5.75), (0, 5.7)], (2.6, 4.3), .35, 1, None)],
    'void1': [('arm', 'arm', [(0, 5.3), (1, 5.3), (2, 3.8), (2.6, 4.6), (2.9, 7.4), (2.9, 9), (0, 9)], (2.4, 4.3), .9, 1, None), ('back', 'arm2', [(8, 3.8), (9, 5.3), (10, 5.3), (10, 9), (7.1, 9), (7.1, 7.4), (7.4, 4.6)], (7.6, 4.3), .9, 1, None)],
    'void2': [('arm', 'arm', [(0, 5.6), (2.6, 5), (2.9, 5.9), (1.2, 7.4), (0, 7.4)], (2.6, 5.45), .35, 1, None)],
}
H, A, A2, T, M, W1, W2, WH = 'head', 'arm', 'arm2', 'tail', 'maw', 'wing', 'wing2', 'whip'
R.update({
    'kappa': [(H, H, [(0, 0), (7, 0), (7, 2.2), (5.6, 3.2), (4.4, 3.5), (1, 3.6), (0, 2)], (4.6, 3.1), .8, 1, None), (A, A, [(0, 4.9), (2.4, 4.6), (3.6, 3.7), (3.6, 5.3), (1.9, 7.4), (0, 7.4)], (3.2, 4.4), .5, 1, None)],
    'kasa': [(T, T, [(3.2, 6.2), (6.2, 6.2), (6.2, 10), (3.2, 10)], (5, 6.4), .4, -1, None), (A, A, [(6.2, 5.3), (9, 5.6), (9, 7), (6.6, 6.9)], (6.7, 5.7), .3, 1, None)],
    'wisp': [(T, T, [(7.2, 4.8), (10, 4.8), (10, 8.6), (7.1, 8.6)], (7.2, 7.7), .5, 1, None), (A, A, [(0, 5.2), (3.3, 5.2), (3.3, 6.9), (2.6, 7.2), (3.1, 10), (0, 10)], (3.2, 6.3), .4, 1, None)],
    'jackalope': [(H, H, [(0, 0), (8, 0), (8, 2.4), (5, 4), (4, 4.3), (0, 4)], (4.3, 3.9), .9, 1, None), (A, A, [(0, 4.9), (2.8, 5), (3.2, 6), (2.6, 7.4), (1.4, 7.4), (0, 6.5)], (3, 5.6), .5, 1, None)],
    'domovoi': [(H, H, [(3.4, .9), (8, .9), (8, 3), (7, 3.6), (6.9, 5.3), (5, 6), (4, 4.4), (3.4, 3)], (6, 3.6), .9, 1, [(3.4, .9), (8, .9), (7.8, 2.8), (6.6, 3.4), (4, 3.4)]), (A, A, [(0, 0), (3, 0), (3, 4), (3.4, 4.8), (4.3, 5), (4.3, 6), (3.3, 6), (3.6, 8.6), (3.6, 9.7), (1.6, 9.7), (1.9, 5.6), (1.2, 5)], (4, 5.4), .5, 1, None)],
    'duende': [(H, H, [(1.3, 0), (10, 0), (10, 3), (9.2, 4.7), (6.5, 3.9), (6.3, 5), (4.6, 5.6), (3.6, 4.6), (1.3, 3.8)], (5.6, 4.7), .6, 1, None), (A, A, [(0, 3.8), (3, 3.8), (4.6, 6.2), (4.4, 8.5), (3, 8.5), (2.6, 6.6), (0, 5.4)], (4.5, 7), .5, 1, None)],
    'tsuchigumo': [(A2, A2, [(7, 1.9), (7.9, 2.6), (10, 6), (10, 10), (8, 10), (7.4, 5)], (7.2, 3.2), .4, -1, None), (A, A, [(0, 1.5), (3, 1.1), (3.4, 3), (2.9, 4.2), (2.6, 9), (0, 10)], (3.2, 3.6), .5, 1, None), (H, M, [(2.5, 3.6), (5.4, 3.6), (5.4, 6.4), (4.6, 8), (2.4, 8)], (4.6, 5), 0, 1, [])],
    'cusith': [(T, T, [(6.8, 0), (10, 0), (10, 4.6), (8, 4.4), (8.1, 3.2), (6.8, 2)], (8.1, 3.7), .5, -1, None), (H, M, [(0, 0), (3, 0), (3.6, 1.6), (2.9, 3.4), (1.4, 4), (0, 3)], (2.9, 2.4), .8, 1, [(0, 0), (2.5, 0), (2.6, 1.8), (1.4, 3), (0, 2.7)])],
    'kitsunebi': [(T, T, [(6.5, 0), (9.2, 0), (9.3, 5.6), (7, 5.4), (6.6, 4.6)], (7, 5), .5, -1, None), (H, M, [(1.6, .8), (4.2, .8), (4.2, 4.4), (3, 5), (1.6, 4.4)], (2.9, 4.3), .7, 1, None)],
    'tikbalang': [(A2, A2, [(7.2, 2.3), (8.6, 2.4), (10, 6), (10, 8), (7.8, 8), (8, 5)], (7.4, 2.7), .5, 1, None), (H, M, [(1.4, 0), (8, 0), (8, 2.4), (5.6, 2.4), (4.6, 2.6), (1.4, 2.6)], (5, 2.3), .7, 1, None), (A, A, [(0, 5.8), (2.6, 3.6), (3.9, 2.3), (4.3, 3.4), (3, 5.8), (2, 7.6), (0, 7.4)], (3.9, 2.8), .5, 1, None)],
    'kelpie': [(T, T, [(8, 3.9), (10, 4.2), (10, 9.4), (8.2, 9)], (8.2, 4.4), .5, -1, None), (H, M, [(0, 0), (5, 0), (5, 3.2), (3.2, 3), (2, 3.8), (0, 4.4)], (2.6, 2.9), 1, 1, [(0, 0), (2.4, 0), (2.6, 1.6), (1.6, 3.2), (0, 3.9)]), (A, A, [(0, 4.6), (1.7, 4.7), (2, 5.6), (3.2, 8.3), (1, 8), (0, 7.6)], (2, 5.4), .5, 1, None)],
    'draugr': [(H, H, [(4, 0), (6.3, 0), (6.3, 2), (5.7, 2.9), (4.6, 2.9), (4, 1.6)], (5.2, 2.2), .7, 1, None), (A, A, [(0, 1.9), (2.2, 2.1), (3.2, 4.5), (4.3, 4.2), (4.4, 5.2), (3.4, 6.8), (2.6, 6.7), (0, 4)], (4.1, 4.8), .5, 1, None)],
    'karkinos': [(A2, A2, [(7.4, 2.7), (9, 3), (9, 5.2), (8.3, 6), (7.2, 5.9), (7.2, 5)], (7.5, 5.5), .4, 1, None), (A, A, [(0, 0), (5.6, 0), (5.6, 3), (3, 4), (2.2, 4.5), (2.9, 5), (2.6, 5.9), (1, 5.6), (.7, 4)], (2.5, 5.4), .4, 1, None)],
    'ahuizotl': [(T, WH, [(5.8, 0), (10, 0), (10, 6.6), (7.6, 6.7), (7, 5.6), (7.4, 4)], (7.1, 6), .5, -1, None), (H, M, [(0, .4), (2.9, .4), (2.9, 3.2), (1.6, 4.4), (0, 3.8)], (2.4, 3.2), .7, 1, None)],
    'siren': [(A2, W2, [(6.4, 2.4), (7.2, 1), (10, 1), (10, 7.6), (7.6, 7.4), (7, 4)], (6.6, 2.8), .5, 1, None), (A, W1, [(0, 1), (2.6, 1), (3.6, 2.4), (3, 4), (2.6, 7.6), (0, 7.6)], (3.4, 2.8), .5, 1, None), (H, H, [(3.4, 0), (6.6, 0), (6.6, 2.2), (5.8, 2.7), (4, 2.6), (3.4, 1.6)], (5, 2.4), .6, 1, None)],
    'ghoul': [(H, M, [(1.8, 0), (4.6, 0), (4.6, 2.6), (3.4, 3.2), (1.8, 2.8)], (4, 2), .6, 1, None), (A2, A2, [(2.6, 5), (4.6, 4.2), (5.8, 4), (5.6, 5.2), (4.8, 6.6), (4.5, 7.8), (2.6, 7.6)], (5.4, 4.4), .4, 1, None), (A, A, [(0, 3.5), (3.6, 3.4), (4.8, 3), (4.9, 4.6), (2, 5.3), (0, 5.5)], (4.5, 3.9), .4, 1, None)],
    'manticore': [(T, WH, [(3.6, 0), (10, 0), (10, 4.4), (8.9, 4.9), (7.8, 4.6), (7.6, 3), (3.6, 2.6)], (8.6, 4.5), .4, -1, None), (H, M, [(0, 2.7), (3.8, 2.7), (4.2, 4.8), (3.7, 7), (2.4, 8), (.6, 6.6), (0, 4.8)], (3.4, 4.8), .6, 1, [(0, 2.7), (3.6, 2.7), (3.7, 4.4), (2.6, 6.2), (.5, 6), (0, 4.8)])],
    'scorpionman': [(T, WH, [(6.8, 1.4), (10, 1.4), (10, 6), (8.6, 6.6), (8.4, 5), (6.8, 3.2)], (8.9, 5.8), .5, -1, None), (H, H, [(2.6, 0), (5.1, 0), (5.1, 2.8), (4.2, 3.6), (3, 3.4), (2.6, 2)], (4, 2.8), .6, 1, None), (A, A, [(0, 1), (2.3, 1), (2.9, 3.9), (2.9, 4.6), (2.3, 7.3), (.9, 7.2), (0, 4.4)], (2.9, 4.2), .3, 1, None)],
    'salamander': [(T, T, [(0, 5.3), (3.6, 5.3), (3.4, 6.6), (1.8, 7), (1.6, 9.6), (0, 9)], (3.3, 6.1), .5, 1, None), (H, M, [(0, 1), (3, 1), (3.2, 3.4), (1.6, 3.2), (0, 2.7)], (2.9, 2.4), .6, 1, None)],
    'sphinx': [(T, T, [(6.8, 4.4), (8.6, 4.4), (8.6, 9.6), (6.4, 9.6), (7.2, 8)], (6.7, 9), .4, -1, None), (A, W2, [(3.3, 5), (4.6, 1.5), (9.6, 0), (10, .6), (8, 3.8), (6, 5.6), (4.6, 6.3)], (3.8, 5), .7, -1, None), (H, H, [(0, 1), (3.2, 1), (3.3, 5), (0, 5)], (1.6, 4), .9, 1, [(0, 1), (3.2, 1), (3.2, 3.6), (0, 3.6)])],
    'yeti': [(A2, A2, [(6.9, 2), (8.4, 3), (10, 6), (10, 8), (7.9, 8), (7.8, 6), (7.2, 4.4)], (7.1, 3), .6, 1, None), (A, A, [(0, 3.6), (1.6, 2.6), (3, 2.5), (3.1, 4.6), (2.2, 6), (1.9, 8.3), (0, 8.3)], (2.5, 3.2), .6, 1, None), (H, H, [(2, 0), (5, 0), (5, 2), (4.2, 3.4), (2.2, 3.3), (2, 2)], (4, 2.4), .7, 1, None)],
    'yukionna': [(H, H, [(4.2, 0), (6.8, 0), (6.6, 2), (5.6, 2.5), (4.4, 2.2)], (5.6, 2.2), .6, 1, None), (A, A, [(0, .6), (4.2, 1.6), (4.1, 2.8), (4.8, 3.3), (5, 5), (4.9, 7.4), (3, 7.4), (3.2, 4), (2.4, 3.5), (0, 3.5)], (4.7, 3.2), .5, 1, None)],
    'krampus': [(T, T, [(7.9, 4.2), (10, 4.2), (10, 7.2), (8, 7)], (8, 6.6), .4, -1, None), (H, M, [(2, 0), (6.7, 0), (6.7, 1), (5, 1.6), (5, 3), (3.6, 3.4), (2.9, 4.3), (2, 4.2)], (4.7, 2.8), .7, 1, None), (A, A, [(0, 2.6), (2, 2.9), (2.8, 4.6), (4.3, 4.4), (4.3, 5.4), (3.5, 6.4), (2.2, 6), (2.2, 8.2), (1.4, 8.2), (1.5, 5.2), (0, 3.6)], (4.1, 4.9), .5, 1, None)],
    'strix': [(A2, W2, [(10.2, -.2), (6.2, -.2), (5.95, 3.3), (6, 6.2), (10.2, 6.5)], (6, 4.6), .5, -1, None), (A, W1, [(-.2, -.2), (3.9, -.2), (4.1, 3.3), (4.1, 6.2), (-.2, 6.5)], (4.1, 4.6), .5, -1, None)],
    'griffin': [(T, T, [(8, 3.8), (10, 3.8), (10, 7.4), (7.8, 7.4)], (8, 6.7), .4, -1, None), (A2, W2, [(3.9, 4.6), (4.1, 1.8), (8, 0), (10, 0), (10, 2), (8, 4.6), (6, 5.6), (4.6, 5.4)], (4.4, 4.8), .7, 1, None), (H, M, [(1.4, 1.4), (4, 1.4), (4, 3), (3.4, 4), (2.4, 4), (1.4, 3.2)], (3.2, 3.6), .7, 1, None), (A, A, [(0, 3.6), (1.3, 3.6), (1.6, 5), (2.4, 5.6), (2.2, 6.6), (1, 6.2), (0, 4.8)], (2.3, 6), .4, 1, None)],
    'jiangshi': [(H, H, [(4.2, 0), (8.6, 0), (8.4, 1.9), (7.4, 2.3), (6, 2.3), (4.2, 2)], (7, 2), .6, 1, None), (A, A, [(0, 2.4), (4, 2.3), (6.3, 2.3), (6.8, 4.6), (2.6, 4.8), (0, 4.4)], (6.7, 3.2), .7, 1, None)],
    'camazotz': [(A2, W2, [(6.7, 3.2), (7, 0), (10, 1), (10, 8), (9, 8), (8, 6), (7.5, 4.6)], (6.8, 3.4), .5, -1, None), (A, W1, [(0, 0), (3, 0), (3.5, 3.2), (2.6, 4.8), (2.5, 5.9), (1, 8), (0, 8)], (3.4, 3.4), .5, -1, None), (H, M, [(3.5, .4), (6.1, .4), (6, 2.6), (5, 3.4), (3.5, 3)], (5, 2.8), .6, 1, None)],
    'banshee': [(H, H, [(1, 0), (10, 0), (10, 3.2), (5, 2.6), (3.4, 2.4), (1.8, 2.2)], (3.2, 2), .7, 1, None)],
    'gargoyle': [(A2, W2, [(4.3, 3.6), (2.6, -.1), (6.5, -.2), (10.2, 3), (10.2, 8.6), (8.4, 8.4), (7, 5), (5.4, 4.6)], (5, 3.7), .6, -1, None), (H, M, [(0, 1.2), (3.2, 1.2), (3.4, 3.4), (2.4, 4.8), (0, 4.7)], (3, 3.4), .7, 1, None)],
    'dullahan': [(T, T, [(8.2, 4), (10, 4), (10, 8), (8.6, 7.6)], (8.4, 4.6), .5, -1, None), (H, M, [(0, 1.6), (2.4, 1.6), (3, 3), (2.6, 4.2), (1, 5), (0, 4.6)], (2.4, 3.8), .7, 1, None), (A, A, [(2, 0), (3.8, 0), (5, 1.2), (5, 2.2), (3.9, 2.2), (2.8, 2.3), (2, 2.3)], (4.8, 1.6), .4, 1, None)],
    'doll': [(A2, A2, [(10, 7.6), (10, 6), (7.6, 3.2), (6.3, 2.4), (5.8, 3.1), (7.2, 5), (8.4, 7.6)], (6.2, 2.8), .5, 1, None), (H, H, [(3.4, 0), (6.6, 0), (6.6, 2.1), (5.4, 2.5), (4.6, 2.5), (3.4, 2)], (5, 2.3), .5, 1, None), (A, A, [(0, 7.6), (0, 6), (2.4, 3.2), (3.7, 2.4), (4.2, 3.1), (2.8, 5), (1.6, 7.6)], (3.8, 2.8), .5, 1, None)],
    'moth': [(A, W1, [(-.2, -.2), (3.4, -.2), (4.6, 2), (4.7, 9), (-.2, 10.2)], (4.7, 4.5), .3, -1, None), (A2, W2, [(10.2, -.2), (6.6, -.2), (5.4, 2), (5.3, 9), (10.2, 10.2)], (5.3, 4.5), .3, -1, None)],
    'unfinished': [(H, H, [(4.6, 0), (8, 0), (8, 1.6), (7, 2.6), (5.6, 2.8), (4.8, 2)], (6, 2.4), .6, 1, None), (A, A, [(0, 0), (1.6, 0), (1.7, 4), (3.6, 3.9), (3.7, 4.8), (1.9, 5), (2.4, 9.9), (1.4, 9.9), (.6, 5), (0, 3.6)], (3.6, 4.4), .5, 1, None)],
    'crane': [(A2, W2, [(4.8, 3), (7, 0), (8.4, 0), (7.4, 3), (10.2, 2.4), (10.2, 3.4), (8, 5.3), (6.5, 5.6), (5.6, 4.4)], (5.6, 4.4), .6, -1, None), (H, M, [(1, 1.2), (3.3, 1.2), (4.1, 4.4), (3.2, 4.4), (2.6, 2.4), (1.2, 3)], (3.8, 4.4), .4, 1, None), (A, A, [(0, 3.8), (3, 4), (3.2, 5), (1.6, 5.2), (0, 4.4)], (3.2, 4.6), .4, 1, None)],
})
BODY2 = {'shiori': 'rig-bodies-2'}


def clean(a):
    """Slivers of the key colour that were shut in between limbs."""
    r, g, b = [a[..., i].astype(int) for i in range(3)]
    m = nd.binary_dilation((r > g + 60) & (b > g + 60) & (abs(r - b) < 90) & (g < 120), iterations=2)
    a[..., 3] = np.where(m, 0, a[..., 3]); return a


def mask(poly, w, h, soft=1.0):
    k = 3; im = Image.new('L', (w * k, h * k), 0)
    if len(poly) > 2:
        ImageDraw.Draw(im).polygon([(x / 10 * w * k, y / 10 * h * k) for x, y in poly], fill=255)
    m = np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255
    return nd.gaussian_filter(m, soft) if soft else m


def second(name, w, h):
    i = SHEET.index(name); im = Image.open(os.path.join(RAW, BODY2.get(name, 'rig-bodies') + '.png')).convert('RGB')
    kx, ky = im.width / 1536, im.height / 1024; k = min(470 / w, 470 / h); dw, dh = round(w * k), round(h * k)
    cx, cy = i % 3 * 512 + 256, i // 3 * 512 + 256; pad = 14
    x0, y0 = cx - dw // 2 - pad, cy - dh // 2 - pad
    c = im.crop((round(x0 * kx), round(y0 * ky), round((x0 + dw + 2 * pad) * kx), round((y0 + dh + 2 * pad) * ky)))
    full = cut(c, None) if True else c
    # cut() crops to the figure: find where that was
    key = np.asarray(c, int); bg = (key[..., 0] > 200) & (key[..., 1] < 90) & (key[..., 2] > 200)
    fg = nd.binary_erosion(~bg, iterations=2); l, n = nd.label(fg); s = nd.sum(fg, l, range(1, n + 1)); o = nd.find_objects(l)[int(np.argmax(s))]
    out = Image.new('RGBA', c.size); out.paste(full, (o[1].start, o[0].start)); sx, sy = c.width / (dw + 2 * pad), c.height / (dh + 2 * pad)
    return out.crop((round(pad * sx), round(pad * sy), round((pad + dw) * sx), round((pad + dh) * sy))).resize((w, h), Image.LANCZOS)


def rig(name):
    out = os.path.join(ART, 'rig'); parts = R[name]; meta = {}
    if True:
        src = Image.open(os.path.join(ART, 'pup', name + '.webp')).convert('RGBA'); w, h = src.size
        a = clean(np.array(src)); Image.fromarray(a).save(os.path.join(ART, 'pup', name + '.webp'), quality=88, method=6)
        two = name in SHEET; body = clean(np.array(second(name, w, h))) if two else a.copy()
        yy, xx = np.mgrid[0:h, 0:w]; ps = []; keepa = body[..., 3].astype(float) / 255
        for pid, kind, poly, piv, rad, z, off in parts:
            m = mask(poly, w, h); p = a.copy(); al = a[..., 3] / 255 * m
            if two and kind != 'head':                                  # the held thing is what differs from the picture without it
                d = np.abs(a[..., :3].astype(int) - body[..., :3].astype(int)).max(-1) * (body[..., 3] > 128) + 255 * (body[..., 3] <= 128)
                df = nd.binary_opening(nd.binary_closing(nd.gaussian_filter(d.astype(float), 1) > 34, iterations=3), iterations=2)
                l, n = nd.label(df & (m > .3) & (a[..., 3] > 60)); s = nd.sum(df, l, range(1, n + 1)) if n else []
                df = np.isin(l, [i + 1 for i in range(n) if s[i] > .06 * max(s)]) if n else df
                df = nd.binary_fill_holes(df) if name == 'killa' else df
                if name == 'killa': df = m > .5
                al = al * np.clip(nd.gaussian_filter(nd.binary_dilation(df, iterations=1).astype(float), .9), 0, 1)
            p[..., 3] = np.clip(al * 255, 0, 255)
            im = Image.fromarray(p); bb = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox(); im = im.crop(bb)
            im.save(os.path.join(out, f'{name}-{pid}.webp'), quality=88, method=6)
            ps.append([pid, kind, round(piv[0] / 10, 3), round(piv[1] / 10, 3), z, round(bb[0] / w, 4), round(bb[1] / h, 4), round((bb[2] - bb[0]) / w, 4), round((bb[3] - bb[1]) / h, 4)])
            rm = mask(poly if off is None else off, w, h, .8) if (off is None or off) else np.zeros((h, w))
            joint = np.clip((rad / 10 * h - np.hypot(xx - piv[0] / 10 * w, yy - piv[1] / 10 * h)) / 2, 0, 1) if rad else 0
            keepa *= 1 - np.clip(rm * 1.6 - .3, 0, 1) * (1 - joint)
        body[..., 3] = np.clip(keepa * 255, 0, 255)
        l, n = nd.label(body[..., 3] > 40); s = nd.sum(body[..., 3] > 40, l, range(1, n + 1)); small = np.isin(l, [i + 1 for i in range(n) if s[i] < .004 * w * h]); body[..., 3] = np.where(small, 0, body[..., 3])
        Image.fromarray(body).save(os.path.join(out, name + '-body.webp'), quality=88, method=6); meta[name] = ps
    return meta


PROPS = {'props-1': ['phoenix', 'tiger', 'wave', 'mountain', 'boulder', 'shell'], 'props-2': ['lotus', 'bell', 'star', 'sun', 'condor', 'willow'], 'props-3': ['armink', 'armred', 'snowcloud', 'flat7', 'fox', 'cranes'], 'flats-1': ['flat1', 'flat2', 'flat3', 'flat4', 'flat5', 'flat6']}


def nobase(p, keep=5):
    """The printed sheet left some props standing on a slab of bare card: take away what is card-coloured and touches the bottom."""
    a = np.array(p); rgb = a[..., :3].astype(int); card = (np.abs(rgb - [250, 240, 222]).max(-1) < 34) & (a[..., 3] > 100); l, n = nd.label(card); low = set(l[-10:].ravel()) - {0}
    slab = np.isin(l, list(low)); rest = (a[..., 3] > 100) & ~slab; border = nd.binary_dilation(nd.binary_opening(rest, iterations=2), iterations=keep)
    lowpart = np.arange(a.shape[0])[:, None] > a.shape[0] * .6
    a[..., 3] = np.where(lowpart & (slab | (a[..., 3] <= 100)) & ~border, 0, a[..., 3]); p = Image.fromarray(a); return p.crop(p.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox())


def props(f):
    sizes = {}; ids = PROPS[f]
    if True:
        im = Image.open(os.path.join(RAW, f + '.png')).convert('RGB')
        for pid, (c, fo) in zip(ids, cells(im, 3, 2, 0 if f != 'flats-1' else .01)):
            if f != 'flats-1': c = c.crop((14, 14, c.width - 14, c.height - 14)); fo = None
            p = fit(cut(c, fo), 460 if pid.startswith('flat') else 420); p = Image.fromarray(clean(np.array(p))) if pid not in ('phoenix', 'condor', 'armred') else p
            if pid in ('wave', 'flat2'): p = nobase(p.crop((0, 0, p.width, p.height - (10 if pid == 'flat2' else 0))))
            os.makedirs(os.path.join(ART, 'prop'), exist_ok=True); p.save(os.path.join(ART, 'prop', pid + '.webp'), quality=86, method=6); sizes[pid] = list(p.size)
    return sizes


def main():
    os.makedirs(os.path.join(ART, 'rig'), exist_ok=True); meta = {}; sizes = {}
    js = os.path.join(HERE, '..', '..', 'js', 'view', 'rig.js'); only = [n for n in os.environ.get('ONLY', '').split(',') if n]
    if only:                                                    # just these puppets; the rest of rig.js stays
        old = open(js).read(); meta = json.loads(old.split('RIG = ')[1].split(';\n')[0]); sizes = json.loads(old.split('PROP = ')[1].split(';\n')[0]); PROPS.clear()
        for n in [n for n in R if n not in only]: R.pop(n)
    with ProcessPoolExecutor() as ex:
        a = [ex.submit(rig, n) for n in R]; b = [ex.submit(props, f) for f in PROPS]
        for j in a: meta.update(j.result())
        for j in b: sizes.update(j.result())
    with open(os.path.join(HERE, '..', '..', 'js', 'view', 'rig.js'), 'w') as fh:
        fh.write('// written by dev/art/rig.py. Each part: id, kind, pivot x y, z, then its box, all in shares of the puppet.\nexport const RIG = ' + json.dumps(meta) + ';\nexport const PROP = ' + json.dumps(sizes) + ';\n')


if __name__ == '__main__':
    main()
