from common import *
import json, os
A = os.path.dirname(os.path.abspath(__file__)) + "/../../worlds/mech/assets/lan/"
def load(n, extra=None):
    m = json.load(open(A + n + ".json")); b = open(A + n + ".bin", "rb").read(); nv, ni, k, of = m["nv"], m["ni"], m["scale"] / 32767, m["off"]
    P = np.frombuffer(b, np.int16, nv * 3, of["pos"]).reshape(-1, 3) * k; U = np.frombuffer(b, np.uint16, nv * 2, of["uv"]).reshape(-1, 2) / 65535; B = np.frombuffer(b, np.uint8, nv, of["bone"]); S = np.frombuffer(b, np.uint8, nv, of["side"]); I = np.frombuffer(b, np.uint32 if m["idx32"] else np.uint16, ni, of["idx"]).reshape(-1, 3); No = np.frombuffer(b, np.int8, nv * 3, of["nor"]).reshape(-1, 3) / 127
    return m, P, U, B, S, I, No
