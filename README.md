# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/iqbalrebel27/wordfreq-sprint-node/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/iqbalrebel27/wordfreq-sprint-node/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the [make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636).

`main.ts` (Node 22, standard library only) reads the text in `/input/<id>.in`
and writes the ten most frequent words to `/output/<id>.out`, one per line as
`<word> <count>`, count descending then word ascending.

It makes one pass over the raw bytes and allocates no string per word
occurrence: words up to 2 letters count in a direct array, words of 3–12
letters are packed into two 32-bit integers (5 bits per letter) and counted
in an open-addressing table over typed arrays, and longer words use a byte
table verified by full byte comparison so hash collisions can never merge
distinct words. The top 10 are selected from the distinct words only, using
the packed integers' left-aligned order for lexicographic ties.

Run:

```sh
node main.ts
```
