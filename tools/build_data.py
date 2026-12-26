"""Builds data/words.txt, data/vectors.bin and data/map.json from GloVe 6B 100d.

GloVe is public domain (PDDL). This reads the copy inside the npm package wink-embeddings-sg-100d:
  npm pack wink-embeddings-sg-100d && tar -xzf wink-*.tgz && python3 tools/build_data.py package/wink-embeddings-sg-100d.json
"""
import json
import re
import sys

import numpy as np
from sklearn.manifold import TSNE

GROUPS = {
    "animals": "dog cat horse cow pig sheep goat lion tiger bear wolf elephant monkey rabbit mouse snake bird eagle chicken duck fish shark whale frog bee",
    "food": "bread cheese butter milk coffee tea wine beer rice soup pizza chocolate cake sugar salt fruit apple orange banana lemon tomato potato egg meat beef pasta",
    "places": "france germany italy spain england ireland russia china japan india brazil mexico canada australia egypt paris london berlin rome madrid moscow beijing tokyo delhi cairo",
    "feelings": "happy sad angry afraid proud ashamed jealous lonely excited bored calm nervous surprised love hate joy fear anger hope grief",
    "family": "mother father sister brother son daughter uncle aunt cousin grandmother grandfather husband wife king queen prince princess man woman boy girl baby",
    "work": "doctor nurse teacher lawyer engineer farmer soldier police artist writer singer actor chef pilot scientist judge",
    "technology": "computer software internet phone laptop keyboard screen robot website email data code network server algorithm",
    "sports": "football soccer basketball baseball tennis golf hockey cricket swimming boxing racing goal coach player referee",
    "sky": "sun moon star planet earth cloud rain snow wind storm thunder lightning ocean river mountain forest desert island",
    "colors": "red blue green yellow purple pink brown black white gray",
    "money": "bank money loan credit debt tax price refund payment card account cash fraud invoice",
}
SKIP = re.compile(r"nazi|rape|porn|nigg|fuck|shit|bitch|slut|whore|fag|sex|kill|murder|suicide|corpse|genocid|terror", re.I)
EXTRA = "sore spine purse noisy barking dinner meals bargain cough fever suitcase luggage passport necklace guitar piano homework exam sofa lamp cheap sunny rainy bake grill hungry thirsty refund stolen wallet password locked reset cancel subscription delivery parcel refunds vegetarian recipe headache dentist umbrella puppy kitten".split()


def main(path):
    d = json.load(open(path))
    chosen = {w: g for g, ws in GROUPS.items() for w in ws.split()}
    words = [w for w in d["words"][:12500] if re.fullmatch(r"[a-z]{2,}|a|i", w) and not SKIP.search(w)][:8000]
    have = set(words)
    words += [w for w in [*chosen, *EXTRA] if w in d["vectors"] and w not in have and not have.add(w)]
    v = np.array([d["vectors"][w][:100] for w in words], dtype=np.float32)
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    q = np.round(v / np.abs(v).max(1, keepdims=True) * 127).astype(np.int8)
    open("data/words.txt", "w").write("\n".join(words))
    q.tofile("data/vectors.bin")
    ix = {w: i for i, w in enumerate(words)}
    names = [w for w in chosen if w in ix]
    m = v[[ix[w] for w in names]]
    m = m - m.mean(0)
    m /= np.linalg.norm(m, axis=1, keepdims=True)
    p = TSNE(perplexity=14, metric="cosine", init="pca", random_state=7, max_iter=3000).fit_transform(m)
    p = (p - p.min(0)) / (p.max(0) - p.min(0))
    json.dump([[w, chosen[w], round(float(x), 4), round(float(y), 4)] for w, (x, y) in zip(names, p)], open("data/map.json", "w"))
    print(len(words), "words,", len(names), "on the map")


main(sys.argv[1])
