/**
 * RETRO TECH CLINIC: AKIHABARA '95
 * Question Engine:
 *  - Groups questions strictly by difficulty (1 -> 2 -> 3)
 *  - Shuffles questions strictly WITHIN each difficulty tier
 *  - Dynamically randomizes A / B / C / D chip labels on every ticket
 *  - Pairs each ticket cleanly with its escalating tier device (1-6, 7-14, 15-20)
 */

(function () {
  'use strict';

  const CHIP_KEYS = ['A', 'B', 'C', 'D'];
  const IC_CODES = [
    ['AKI-7401', 'AKI-7402', 'AKI-7403', 'AKI-7404'],
    ['Z80-95A', 'Z80-95B', 'Z80-95C', 'Z80-95D'],
    ['YM-2612A', 'YM-2612B', 'YM-2612C', 'YM-2612D'],
    ['SH-9501', 'SH-9502', 'SH-9503', 'SH-9504']
  ];

  function fisherYates(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  class QuestionEngine {
    constructor(questionBank, deviceList) {
      this.questionBank = questionBank || [];
      this.deviceList = deviceList || [];
    }

    /**
     * Generates a fresh 20-ticket repair shift:
     * Tier 1 (Easy) shuffled -> Tier 2 (Medium) shuffled -> Tier 3 (Hard) shuffled
     * Every ticket has dynamically remapped A/B/C/D options.
     */
    buildShiftTickets() {
      const tiers = [1, 2, 3];
      const orderedQuestions = [];

      tiers.forEach((tier) => {
        const bucket = this.questionBank.filter((q) => (q.difficulty || 1) === tier);
        const shuffledBucket = fisherYates(bucket);
        orderedQuestions.push(...shuffledBucket);
      });

      // Fallback if any question has unexpected difficulty
      const usedIds = new Set(orderedQuestions.map((q) => q.id));
      const extras = this.questionBank.filter((q) => !usedIds.has(q.id));
      if (extras.length) {
        orderedQuestions.push(...fisherYates(extras));
      }

      const devicesByTier = {
        1: this.deviceList.filter((d) => d.tier === 1),
        2: this.deviceList.filter((d) => d.tier === 2),
        3: this.deviceList.filter((d) => d.tier === 3)
      };
      const tierCursors = { 1: 0, 2: 0, 3: 0 };

      return orderedQuestions.map((q, index) => {
        const tier = q.difficulty || 1;
        const pool = devicesByTier[tier] && devicesByTier[tier].length
          ? devicesByTier[tier]
          : this.deviceList;
        const device = pool[tierCursors[tier] % pool.length] || this.deviceList[index % this.deviceList.length];
        tierCursors[tier] = (tierCursors[tier] || 0) + 1;

        const remapped = this.remapOptions(q, index);

        return {
          ticketNumber: index + 1,
          totalTickets: orderedQuestions.length,
          shift: tier,
          questionId: q.id,
          topic: q.topic || '中華文化',
          prompt: q.prompt,
          explanation: q.explanation,
          choices: remapped.choices,       // [{ key: 'A', text, isCorrect, icCode }, ...]
          correctKey: remapped.correctKey, // 'A' | 'B' | 'C' | 'D'
          correctText: remapped.correctText,
          device: device
        };
      });
    }

    remapOptions(question, index) {
      const originalEntries = CHIP_KEYS.map((origKey) => ({
        origKey,
        text: question.options[origKey],
        isCorrect: origKey === question.answer
      }));

      const shuffled = fisherYates(originalEntries);
      const codeSet = IC_CODES[index % IC_CODES.length];

      let correctKey = 'A';
      let correctText = '';
      const choices = shuffled.map((entry, idx) => {
        const newKey = CHIP_KEYS[idx];
        if (entry.isCorrect) {
          correctKey = newKey;
          correctText = entry.text;
        }
        return {
          key: newKey,
          text: entry.text,
          isCorrect: entry.isCorrect,
          icCode: codeSet[idx]
        };
      });

      return { choices, correctKey, correctText };
    }
  }

  window.QuestionEngine = QuestionEngine;
})();
