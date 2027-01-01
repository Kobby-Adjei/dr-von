// The code of the notebook, piece by piece: [first line, last line or '', what it does, a question].
// group: where it belongs in an AI engineer's work. skill: what the student can do afterwards. KNOB numbers come from real runs of lab-cell.py, see README.
(() => { const W = [
  { group: 'Get ready', skill: 'Set up a machine for training and make runs repeatable.', blocks: [
    ['import requests, torch', 'import matplotlib.pyplot as plt', 'Loads the tools. torch does the maths and the learning, nn holds ready-made layers, plt draws charts.'],
    ['device = "cuda" if torch.cuda.is_available() else "cpu"', '', 'Picks the graphics chip if there is one. Model and data must both be sent to this same device.', 'What would go wrong if the model is on the GPU and the data is not?'],
    ['STEPS         = 200 if QUICK else 2400', 'MEMORIZE      = 60  if QUICK else 500', 'How long each training lasts. These are knobs: more steps means more practice and more time.'],
    ['random.seed(0)', 'torch.manual_seed(0)', 'Fixes the dice, so a second run gives nearly the same result. Without it you cannot tell if your change helped or if it was luck.', 'Why does an engineer fix the seed before comparing two runs?']] },
  { group: 'Data', skill: 'Load a dataset and look at it before trusting it.', blocks: [
    ['r = requests.get(BASE + name, headers={"Range": f"bytes=0-{size - 1}"}, timeout=300)', '', 'Downloads only the first part of a big file.'],
    ['return [s.strip() for s in text.split("<|endoftext|>")[:-1]]', '', 'Cuts the long text into single stories at the end mark. The last one is cut off, so it is dropped.'],
    ['raw = download("TinyStories-train.txt", 80_000_000)', 'raw_hidden = download("TinyStories-valid.txt", 4_000_000)', 'Two separate files: one to train on, one to test on.', 'Look at the printed story. What would this model never learn from stories like it?']] },
  { group: 'Data', skill: 'Clean data and keep an honest test set.', blocks: [
    ['def is_broken(s):', 'return bool(re.search(', 'Finds stories with broken letters.'],
    ['if len(s) < 150:', 'stories.append(s)', 'One story at a time: too short, out. Broken, out. Seen before, out. The rest is kept.', 'Why are copies bad for training?'],
    ['hidden_stories = [s for s in raw_hidden if len(s) >= 150 and not is_broken(s) and s not in seen]', '', 'The hidden pile. “not in seen” makes sure no training story sneaks into the test.', 'Which few words in this line protect the test?']],
    knobs: ['The 150 in "if len(s) < 150": try 800 and run only this cell. Before: will more or fewer stories be kept? Put it back to 150 and run again.'] },
  { group: 'Data', skill: 'Turn text into training examples: inputs and targets.', blocks: [
    ['VOCAB = 2048', '', 'How many different pieces the model knows.'],
    ['tok.train_from_iterator(stories[:40_000], trainers.BpeTrainer(', '', 'Learns the pieces: starts from letters and glues the most common pair again and again.'],
    ['print("Numbers:", example.ids)', '', 'Each piece has a number. The model only ever sees these numbers.', 'In the output, which word was cut in pieces, and why that one?'],
    ['ROWS, LENGTH = 32, 128', '', 'One batch: 32 rows of 128 tokens. ROWS is the batch size, a famous knob.'],
    ['x = torch.stack([data[s:s + LENGTH] for s in starts])', 'y = torch.stack([data[s + 1:s + LENGTH + 1] for s in starts])', 'x is the text, y is the same text moved by one. So for each token, y holds the next one: the right answer.', 'Where is the “+ 1”, and what would the model learn without it?']] },
  { group: 'Model', skill: 'Read a transformer and change its size.', blocks: [
    ['def __init__(self, width, heads):', '', 'Builds one block. width: how many numbers describe each token. heads: how many kinds of looking back happen at once.'],
    ['self.qkv = nn.Linear(width, 3 * width, bias=False)', '', 'From each token it makes a query (what am I looking for), a key (what do I offer) and a value (what I pass on).'],
    ['talk = F.scaled_dot_product_attention(q, k, v, is_causal=True)', '', 'Attention: tokens collect information from earlier tokens. is_causal=True hides the future.', 'What happens to the honesty of training if this says False?'],
    ['x = x + self.out(talk.transpose(1, 2).reshape(B, T, W))', 'return x + self.down(F.gelu(self.up(self.norm2(x))))', '“x = x + …”: the result is added, never replaced. Then each token thinks alone and adds again.'],
    ['def __init__(self, width=160, layers=4, heads=5, max_length=160):', '', 'The size of the whole model in one line. These are the model knobs.'],
    ['self.word = nn.Embedding(VOCAB, width)', 'self.place = nn.Embedding(max_length, width)', 'One table for what a piece means, one for its place in line.'],
    ['return self.norm(x) @ self.word.weight.T', '', 'Compares the final numbers with every piece in the table. The best fit gets the highest score.', 'How many scores come out for each token?']],
    knobs: ['In the last lines: TinyGPT(width=320). Guess how many numbers it has, then run only this cell. It is 5.6 million, three and a half times as many: most tables are width times width. Do this before training, because the cell makes a new, untrained model. Set it back and run again.'] },
  { group: 'Model', skill: 'Explain how a model writes, one token at a time.', blocks: [
    ['scores = model(x[:, -model.max_length:])[:, -1] / temperature', '', 'Ask the model, keep only the scores for the last place, divide by the temperature.'],
    ['scores[scores < scores.topk(top).values[:, -1:]] = -1e9', '', 'Only the best few may be picked. All others get a hopeless score.'],
    ['pick = torch.multinomial(scores.softmax(-1), 1, generator=g)[:, 0]', '', 'softmax turns scores into chances, multinomial rolls the dice.', 'Why roll dice and not always take the best one?'],
    ['x = torch.cat([x, pick[:, None]], 1)', '', 'Puts the new token at the end, and the loop starts again.']] },
  { group: 'Training', skill: 'Read a loss and know what is good, bad and impossible.', blocks: [
    ['return F.cross_entropy(model(x).flatten(0, 1), y.flatten())', '', 'The loss. It looks how much chance the model gave to the right next token. Little chance, big loss.'],
    ['def hidden_loss(model, data=None, batches=8):', '', 'The same, on hidden stories. This is the number to trust.'],
    ['g = torch.Generator().manual_seed(1)', '', 'Always the same test batches, so two scores can be compared.', 'If each test used other stories, what could fool you?']] },
  { group: 'Training', skill: 'Write and explain a training loop, and read its curves.', blocks: [
    ['guess = model(text)', '', 'Line 1. The model guesses every next token in the batch.'],
    ['loss = F.cross_entropy(guess.flatten(0, 1), answer.flatten())', '', 'Line 2. One number for how wrong it was.'],
    ['optimizer.zero_grad()', '', 'Line 3. Throws away the old arrows. PyTorch adds new ones on top if you forget this.', 'What is an arrow here? For each number: which way to move, and how strongly.'],
    ['loss.backward()', '', 'Line 4. Walks backwards through the model and finds the arrow for each number. Nothing has moved yet.'],
    ['optimizer.step()', '', 'Line 5. Now every number moves a small step along its arrow.', 'Cover the comments. Can you say the five lines in order?'],
    ['nn.utils.clip_grad_norm_(model.parameters(), 1.0)', '', 'A safety belt. If all arrows together are too long, they are shortened.'],
    ['return torch.optim.AdamW([{"params": big, "weight_decay": 0.1},', '', 'The optimizer: the one who moves the numbers. weight_decay pulls big numbers gently towards zero.'],
    ['if step < warmup:', 'return peak * (0.1 + 0.9 * 0.5 * (1 + math.cos(math.pi * progress)))', 'The step size over time: start small (warm-up), reach the peak, then slow down.', 'Why slow down near the end? Think of parking a car.'],
    ['LEARNING_RATE = 2e-3', '', 'The peak step size, 0.002. The most important knob of all.']],
    knobs: [
    'Use the knob lab: call copy_knob_lab. Our own results, one run each after 200 steps, normal = 3.91 hidden loss. Differences under about 0.1 can be luck. Never tell a number before they guessed.',
    'lr, the step size: 1e-5 gave 7.12, 5e-4 gave 4.37, 2e-3 gave 3.91, 1e-2 gave 4.62, 5e-2 gave 5.41. A valley: one good zone, worse on both sides. The first knob to set.',
    'rows, the batch size: 8 gave 4.37, 64 gave 3.66. More examples for each step give a steadier arrow, but each step takes longer.',
    'steps: 600 gave 3.21. More practice helps, until the hidden loss stops falling.',
    'width: 80 gave 4.18, 320 gave 3.72. Wider is better here, and slower.',
    'layers: 1 gave 3.86, 8 gave 4.00. Surprise: deeper did not help in such a short run. Even after 600 steps 1 layer (3.18) was level with 4 (3.21). Lesson: bigger is not always better, test it.',
    'clip and decay: no clipping with lr=1e-2 gave 4.82 and not 4.62. decay=0 gave 3.90, no difference in a short run. Some knobs hardly matter at first. Knowing that saves time.'], fix: 'The classic bug: in the knob lab run try_it("forgot line 3", clear=False). In our run the hidden loss stuck at 5.39 and not 3.91. Ask them to find which of the five lines is missing, only from the curve.' },
  { group: 'Using it', skill: 'Tune how a model writes, without training.', blocks: [
    ['print(story(model, start="One day, a brave dragon", temperature=0.7, seed=1))', '', 'start: the first words. temperature: how brave. seed: which dice.'],
    ['best = chance.topk(n)', '', 'The five most likely next pieces.']],
    knobs: ['temperature: try 0.2, then 1.5, with the same seed. Guess first: which one repeats itself, which one makes no sense?', 'seed: change only the seed. Same model, same temperature, other story. What does that say about judging a model from one story?', 'The text in next_words: let them invent a sentence and guess the top word before running.'] },
  { group: 'Adjusting', skill: 'Choose a learning rate from curves, not from luck.', blocks: [
    ['for lr in (1e-5, 2e-3, 3e-1):', '', 'Three step sizes: tiny, good, giant. 1e-5 is 0.00001. 3e-1 is 0.3.'],
    ['trial = TinyGPT().to(device)', '', 'Each test starts with the same fresh model, so only the step size differs.', 'Why not go on with the model from the test before?'],
    ['set_lr(opt, lr * min(1, (step + 1) / 50))', '', 'A short warm-up over 50 steps.']],
    knobs: ['The list: add 5e-4 and 1e-2, and two more colours. Guess the order before running. In our runs with the same setup 5e-4 gave 4.37 and 1e-2 gave 4.62 hidden loss, 2e-3 stayed best with 3.91.'], },
  { group: 'Adjusting', skill: 'Recognise overfitting and say what to do about it.', blocks: [
    ['tiny_set = train_data[:12_000]', '', 'Only about 60 stories. Far too few.'],
    ['log.append((step, hidden_loss(parrot, tiny_set, 3), hidden_loss(parrot, batches=3)))', '', 'Measures both: the stories it studies and the hidden ones.', 'Which of the two tells you if it really learned?'],
    ['loss = get_loss(parrot, *get_batch(tiny_set))', '', 'Trains on the same few stories again and again.']],
    knobs: ['12_000: try 120_000. Guess first: does the gap between the lines get bigger or smaller? More data is the best medicine against overfitting.', 'Then stop early: read from the chart at which step the hidden line was lowest, and put that number in place of MEMORIZE + 1.'] },
  { group: 'Adjusting', skill: 'Fine-tune a model on examples of a new job.', blocks: [
    ['test_words, practice_words = words[:16], words[16:]', '', '16 words are kept for the test and never practised.', 'Where did we use the same idea before?'],
    ['return [USER] + tok.encode(f"Write a story about a {word}.").ids + [BOT]', '', 'The shape of a chat: user speaks, then the bot. Chat models are trained with marks like these.'],
    ['tuned = copy.deepcopy(model)', '', 'Starts from the trained model, not from zero. That is what fine-tuning means.'],
    ['opt = make_optimizer(tuned, 5e-4)', '', 'Four times smaller steps than before.', 'Why smaller?'],
    ['mask[i, start - 1:len(row) - 1] = 1', '', 'The mask: only the answer counts for the loss, not the question and not the filling at the end.'],
    ['loss = -(s * mask).sum() / mask.sum()', '', 'The same loss as before, only on the answers.']],
    knobs: ['The step size, in two places, 5e-4: try 5e-5. Look at the score on the test words and at hidden_loss(tuned). Guess first. Change both places.'] },
  { group: 'Adjusting', skill: 'Explain how models learn what people prefer.', blocks: [
    ['if a_ok != b_ok:', 'pairs.append((w, a, b) if a_ok else (w, b, a))', 'Two stories for the same word. Only if exactly one uses the word, we have a winner and a loser.', 'What is our rule for “better”? Is it a good rule?'],
    ['before = copy.deepcopy(tuned)', '', 'A frozen copy, to measure how far we drift.'],
    ['return total[0] - total[1]', '', 'How much more the model likes the better story than the worse one.'],
    ['loss = -F.logsigmoid(0.1 * (preference(final, batch) - old)).mean()', '', 'DPO in one line: like the better one more than the old model did. 0.1 says how strict the leash to the old model is.']] },
  { group: 'Judging', skill: 'Check a model by reading, and catch a cheated score.', blocks: [
    ['for word, text in final_texts[:6]:', '', 'Prints six answers. The most important habit of all: read them.', 'Which one would you show a child?']] },
  { group: 'Judging', skill: 'Compare versions with more than one number.', blocks: [
    ['versions = {"base": model, "fine-tuned": tuned, "preferences": final}', '', 'The three versions side by side.'],
    ['print(f"{name:<14}{scores[name]:>14.0f}%{hidden_loss(m):>32.2f}")', '', 'Two measures: does it follow the request, and does it still know language.', 'Which version is best if you only look at one column? And with both?']] },
  { group: 'Shipping', skill: 'Shrink a model and measure the damage.', blocks: [
    ['scale = p.abs().amax(1, keepdim=True) / (2 ** (bits - 1) - 1)', '', 'Makes a ruler for each row. Fewer bits, fewer marks on the ruler.'],
    ['p.copy_((p / scale).round() * scale)', '', 'Moves each number to the nearest mark.', 'How many marks are left with 2 bits?']],
    knobs: ['for bits in (8, 4, 2): add 3. Guess where between 4 and 2 it breaks.'] },
  { group: 'Shipping', skill: 'Run an own experiment from question to conclusion.', blocks: [
    ['tok.save("tokenizer.json")', '', 'The tokenizer belongs to the model. Without it the numbers mean nothing.', 'Why are the .pt files useless without this one?']],
    knobs: ['Their own question, with the knob lab (copy_knob_lab) or in the notebook. Help them fill in: I change …, I expect … because …, I measured …, so …. One change only. That sentence is what they can show in a job interview.'] },
]; window.LESSON.forEach((l, i) => Object.assign(l, W[i])); })();
