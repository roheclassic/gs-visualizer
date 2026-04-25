import { expect, test, describe } from "bun:test";
import { runGaleShapley, DEFAULT_PREFS } from "./gs";

describe("Gale-Shapley Algorithm", () => {
  test("正直な申告で期待通りのマッチングになるか", () => {
    const trace = runGaleShapley(DEFAULT_PREFS.proposers, DEFAULT_PREFS.acceptors);
    const finalMatch = trace[trace.length - 1].engagements;

    // A1 が正直なら P1 とマッチするはず（以前確認したロジック）
    expect(finalMatch.A1).toBe("P1");
    expect(finalMatch.A2).toBe("P3");
    expect(finalMatch.A3).toBe("P2");
  });

  test("全員がマッチングされているか", () => {
    const trace = runGaleShapley(DEFAULT_PREFS.proposers, DEFAULT_PREFS.acceptors);
    const finalState = trace[trace.length - 1];

    expect(finalState.freeMen.length).toBe(0);
    expect(Object.keys(finalState.engagements).length).toBe(3);
  });


  test("A1が戦略的な嘘（P1を最下位にする）をつくことで、第一希望のP3を獲得できるか", () => {
    // 1. A1の選好リストだけを書き換える（P1を2位から3位へ）
    // True:  P3 > P1 > P2
    // False: P3 > P2 > P1
    const manipulatedPrefs = {
      ...DEFAULT_PREFS,
      acceptors: {
        ...DEFAULT_PREFS.acceptors,
        A1: ["P3", "P2", "P1"], // P1をあえて最下位にする
      },
    };

    // 2. アルゴリズムを実行
    const trace = runGaleShapley(manipulatedPrefs.proposers, manipulatedPrefs.acceptors);
    const finalMatch = trace[trace.length - 1].engagements;

    // 3. 検証：A1が正直な時（P1）よりも良い相手（P3）とマッチしているか
    expect(finalMatch.A1).toBe("P3");

    // 💡 補足：A1がP1を拒絶（Rejected）したことで、全体のマッチングが変わっていることも確認
    expect(finalMatch.A2).toBe("P1");
    expect(finalMatch.A3).toBe("P2");
  });
});