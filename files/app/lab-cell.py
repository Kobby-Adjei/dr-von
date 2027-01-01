# KNOB LAB: change one thing, train a small fresh model for a moment, compare.
# Run parts 0 to 7 of the notebook once before this. Your trained model is not touched.
LAB = {}

def try_it(name, lr=2e-3, rows=32, width=160, layers=4, heads=5, steps=200, clip=1.0, decay=0.1, clear=True, data=None):
    global ROWS
    old_rows, ROWS = ROWS, rows
    try:
        torch.manual_seed(0)
        m = TinyGPT(width=width, layers=layers, heads=heads).to(device)
        opt = make_optimizer(m, lr)
        opt.param_groups[0]["weight_decay"] = decay
        log, started = [], time.time()
        for step in range(steps):
            set_lr(opt, lr * min(1, (step + 1) / 50))            # warm up for 50 steps
            loss = get_loss(m, *get_batch(train_data if data is None else data))
            if clear:
                opt.zero_grad()
            loss.backward()
            nn.utils.clip_grad_norm_(m.parameters(), clip)
            opt.step()
            if step % 5 == 0:
                log.append((step, loss.item()))
        seconds = time.time() - started
    finally:
        ROWS = old_rows                                          # test every run on the same batches
    LAB[name] = log
    print(f"{name:<22} hidden loss {hidden_loss(m):.2f}   {count(m):>10,} numbers   {seconds:.0f} s")

def compare():
    plt.figure(figsize=(8, 4))
    for name, log in LAB.items():
        plt.plot(*zip(*log), label=name, linewidth=2)
    plt.xlabel("step"); plt.ylabel("training loss"); plt.legend(); plt.show()

try_it("normal")
try_it("my change", lr=5e-4)     # <- change ONE thing here, guess first, then run
compare()
