"""A pretend speech model with the same files, inputs and outputs as the real one. It hears nothing: it always "says" one of
three Dutch texts, so that fetching, cutting, timing, stopping and storing can be tested without the real 300 MB.
    python3 test/mock/model/make.py <folder>      (needs: pip install onnx numpy)
Then build with `MOCK_MODEL=<folder> node build.mjs` and start the mock server with the same MOCK_MODEL."""
import hashlib, json, os, sys
import numpy as np
import onnx
from onnx import TensorProto as T, helper as h, numpy_helper as nh

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
tok = json.load(open(os.path.join(HERE, '../../../src/transcribe/earshot/assets/tokenizer.json')))
vocab, ids = tok['vocab'], tok['ids']
piece = {p: i for i, p in reversed(list(enumerate(vocab)))}
TEXTS = ['Goed, dan gaan we verder met het volgende deel. De markt voor brood is een goed voorbeeld, want iedereen koopt het.',
         'Vandaag bekijken we de vraag en het aanbod. Als de prijs stijgt, dan kopen mensen minder. Dat noemen we de wet van de vraag.',
         'Zijn er nog vragen? Nee? Dan maken we samen een oefening over de prijselasticiteit van de vraag.']
def encode(text):
    s, out = '▁' + text.replace(' ', '▁'), []
    while s:
        n = next(n for n in range(min(len(s), 24), 0, -1) if s[:n] in piece); out.append(piece[s[:n]]); s = s[n:]
    return out
EOS, PROMPT = 3, 5
rows = [[ids['<|de|>'] if i == 0 else ids['<|nl|>']] + encode(t) for i, t in enumerate(TEXTS)]  # the first text is first taken for German
wide = max(map(len, rows)) + 1
table = np.array([r + [EOS] * (wide - len(r)) for r in rows], np.int64)

const = lambda name, v, t=np.int64: nh.from_array(np.array(v, t), name)
vi = h.make_tensor_value_info
def save(name, nodes, inputs, outputs, init):
    init = [*init, nh.from_array(np.random.default_rng(1).random((512, 512), np.float32) / 256, 'weights')]
    m = h.make_model(h.make_graph(nodes, name, inputs, outputs, init), opset_imports=[h.make_opsetid('', 17)], ir_version=8)
    onnx.checker.check_model(m)
    for f in (name, name + '.data'):
        if os.path.exists(os.path.join(OUT, f)): os.remove(os.path.join(OUT, f))
    onnx.save_model(m, os.path.join(OUT, name), save_as_external_data=True, all_tensors_to_one_file=True, location=name + '.data', size_threshold=1024)
S = [h.make_node('Shape', ['features'], ['shape']), h.make_node('Gather', ['shape', 'one'], ['T1']), h.make_node('Add', ['T1', 'seven'], ['T7']), h.make_node('Div', ['T7', 'eight'], ['S1'])]
nums = [const('one', [1]), const('seven', [7]), const('eight', [8])]

# the encoder does some useless multiplying, so that a piece takes about as long as it would on a real computer
heavy = [h.make_node('ReduceMean', ['features'], ['m'], keepdims=0), h.make_node('Add', ['weights', 'm'], ['x0'])]
heavy += [h.make_node('MatMul', [f'x{i}', 'weights'], [f'x{i + 1}']) for i in range(int(os.environ.get('HEAVY', 12)))]
heavy += [h.make_node('ReduceMean', [heavy[-1].output[0]], ['y'], keepdims=0), h.make_node('Mul', ['y', 'nil'], ['zero'])]
for name in ('encoder.onnx', 'encoder-fp16.onnx'):
    save(name, S + heavy + [h.make_node('Concat', ['one', 'heads', 'S1', 'dim'], ['cs'], axis=0), h.make_node('Expand', ['zero', 'cs'], ['cross_k']), h.make_node('Expand', ['zero', 'cs'], ['cross_v']),
         h.make_node('Concat', ['one', 'S1', 'four'], ['hs'], axis=0), h.make_node('Expand', ['zero', 'hs'], ['h_ts']), h.make_node('Expand', ['zero', 'hs'], ['h_wb'])],
         [vi('features', T.FLOAT, [1, 'T', 128])], [vi('cross_k', T.FLOAT, [1, 2, 'S', 128]), vi('cross_v', T.FLOAT, [1, 2, 'S', 128]), vi('h_ts', T.FLOAT, [1, 'S', 4]), vi('h_wb', T.FLOAT, [1, 'S', 4])],
         [*nums, const('heads', [2]), const('dim', [128]), const('four', [4]), const('nil', 0.0, np.float32)])

save('decoder.onnx', [
    h.make_node('Shape', ['cross_k'], ['cks']), h.make_node('Gather', ['cks', 'two'], ['S1']), h.make_node('Mod', ['S1', 'three'], ['row']),
    h.make_node('Cast', ['total_seq_len'], ['total'], to=T.INT64), h.make_node('Sub', ['total', 'prompt'], ['at']), h.make_node('Min', ['at', 'last'], ['at1']),
    h.make_node('Gather', ['table', 'row'], ['said'], axis=0), h.make_node('Reshape', ['said', 'minus'], ['said1']), h.make_node('Reshape', ['at1', 'minus'], ['at2']), h.make_node('Gather', ['said1', 'at2'], ['token'], axis=0),
    h.make_node('OneHot', ['token', 'depth', 'offon'], ['logits']),
    h.make_node('Shape', ['input_ids'], ['is']), h.make_node('Gather', ['is', 'one'], ['n']), h.make_node('Concat', ['one', 'one', 'n', 'one'], ['ps'], axis=0), h.make_node('Expand', ['nil', 'ps'], ['more']),
    h.make_node('Concat', ['past_k_0', 'more'], ['present_k_0'], axis=2), h.make_node('Concat', ['past_v_0', 'more'], ['present_v_0'], axis=2)],
    [vi('input_ids', T.INT64, [1, 'n']), vi('cross_k', T.FLOAT, [1, 2, 'S', 128]), vi('cross_v', T.FLOAT, [1, 2, 'S', 128]), vi('past_k_0', T.FLOAT, [1, 1, 'P', 1]), vi('past_v_0', T.FLOAT, [1, 1, 'P', 1]), vi('seqlens_k', T.INT32, [1]), vi('total_seq_len', T.INT32, [])],
    [vi('logits', T.FLOAT, [1, len(vocab)]), vi('present_k_0', T.FLOAT, [1, 1, 'Q', 1]), vi('present_v_0', T.FLOAT, [1, 1, 'Q', 1])],
    [const('one', [1]), const('two', [2]), const('three', [3]), const('prompt', PROMPT), const('last', wide - 1), const('minus', [-1]), nh.from_array(table, 'table'), const('depth', len(vocab)), const('offon', [0.0, 1.0], np.float32), const('nil', 0.0, np.float32)])

# the words are spread evenly over the piece
save('align.onnx', S + [
    h.make_node('Squeeze', ['S1', 'nul'], ['s']), h.make_node('Range', ['zero', 's', 'step'], ['r']), h.make_node('Cast', ['r'], ['rf'], to=T.FLOAT), h.make_node('Cast', ['s'], ['sf'], to=T.FLOAT), h.make_node('Div', ['rf', 'sf'], ['rn']), h.make_node('Unsqueeze', ['rn', 'one'], ['rs']),
    h.make_node('Size', ['labels'], ['l']), h.make_node('Range', ['zero', 'l', 'step'], ['c']), h.make_node('Cast', ['c'], ['cf'], to=T.FLOAT), h.make_node('Add', ['cf', 'half'], ['ch']), h.make_node('Cast', ['l'], ['lf'], to=T.FLOAT), h.make_node('Div', ['ch', 'lf'], ['cn']),
    h.make_node('Sub', ['rs', 'cn'], ['d']), h.make_node('Abs', ['d'], ['da']), h.make_node('Mul', ['da', 'steep'], ['lp']), h.make_node('Concat', ['S1', 'one'], ['bs'], axis=0), h.make_node('Expand', ['blank', 'bs'], ['b']), h.make_node('Concat', ['lp', 'b'], ['ctc'], axis=1),
    h.make_node('Concat', ['T1', 'two'], ['fs'], axis=0), h.make_node('Expand', ['nil', 'fs'], ['boundary'])],
    [vi('h_ts', T.FLOAT, [1, 'S', 4]), vi('h_wb', T.FLOAT, [1, 'S', 4]), vi('features', T.FLOAT, [1, 'T', 128]), vi('labels', T.INT64, ['L'])], [vi('ctc', T.FLOAT, ['S', 'L1']), vi('boundary', T.FLOAT, ['T', 2])],
    [*nums, const('nul', [0]), const('two', [2]), const('zero', 0), const('step', 1), const('half', 0.5, np.float32), const('steep', -60.0, np.float32), const('blank', -3.0, np.float32), const('nil', 0.0, np.float32)])

# the same for a graphics chip, in the layout of earshot/gpu_decoder.ts: every token only knows which one comes after it
E, HEADS, D, V = 256, 2, 128, len(vocab)
chain = [ids['<|clean|>'], ids['<|nl|>'], *encode('Vandaag bekijken we de vraag en het aanbod. Waarom stijgt een prijs, of daalt hij juist?'), EOS]
assert len(set(chain)) == len(chain) and len(chain) < E, 'a token comes twice'
tensors, blob = {}, bytearray()
def put(name, data): tensors[name] = {'offset': len(blob), 'size': len(data)}; blob.extend(data); blob.extend(b'\0' * (-len(blob) % 16))
def matrix(name, K, N, ones=(), block=32):
    q = np.zeros((N, K), np.uint8); s = np.zeros((N, K // block), np.float32)
    for n, k in ones: q[n, k] = 15; s[n, k // block] = 1 / 15
    tensors[name] = {'K': K, 'N': N, 'block': block}; put(name + '.q', (q[:, ::2] | q[:, 1::2] << 4).tobytes()); put(name + '.s', s.tobytes()); put(name + '.m', np.zeros_like(s).tobytes())
flat = lambda name, n: put(name, np.ones(n, np.float32).tobytes())
matrix('emb', E, V, [(t, i) for i, t in enumerate(chain)]); matrix('lm', E, V, [(chain[i + 1], i) for i in range(len(chain) - 1)])
for n, K, N in (('qkv', E, (HEADS + 2 * HEADS) * D), ('o', HEADS * D, E), ('cq', E, HEADS * D), ('co', HEADS * D, E), ('gateup', E, 2 * E), ('down', E, E)): matrix('l0.' + n, K, N)
for n, size in (('l0.ln1', E), ('l0.ln2', E), ('l0.ln3', E), ('norm', E), ('l0.qn', D), ('l0.kn', D), ('l0.cqn', D)): flat(n, size)
json.dump({'config': {'hidden': E, 'heads': HEADS, 'kv_heads': HEADS, 'head_dim': D, 'layers': 1, 'inter': E, 'vocab': V, 'rope_theta': 10000, 'eps': 1e-6}, 'tensors': tensors}, open(os.path.join(OUT, 'decoder.json'), 'w'))
open(os.path.join(OUT, 'decoder.bin'), 'wb').write(blob)
files = {f: [os.path.getsize(os.path.join(OUT, f)), hashlib.sha256(open(os.path.join(OUT, f), 'rb').read()).hexdigest()] for f in sorted(os.listdir(OUT)) if f != 'files.json'}
json.dump(files, open(os.path.join(OUT, 'files.json'), 'w'), indent=1)
print(json.dumps({f: v[0] for f, v in files.items()}))
