import { parseLabels, score, tune } from './metrics';

describe('score', () => {
  it('computes MAE, exact and within-one rates', () => {
    const s = score([
      { expected: 10, predicted: 10 },
      { expected: 10, predicted: 9 },
      { expected: 10, predicted: 13 },
      { expected: 5, predicted: 5 },
    ]);
    expect(s).toEqual({ n: 4, mae: 1, exact: 0.5, within1: 0.75 });
  });
  it('handles no rows', () => {
    expect(score([]).n).toBe(0);
  });
});

describe('tune', () => {
  // Two reps whose flexion only reaches 70°: default 50° misses them, tuning must not.
  const shallow = { angles: [170, 70, 170, 68, 172], expected: 2 };
  const deep = { angles: [170, 40, 165, 35, 170, 45, 170], expected: 3 };

  it('finds thresholds that count every trace correctly', () => {
    const { thresholds, mae } = tune([shallow, deep]);
    expect(mae).toBe(0);
    expect(thresholds.flexedBelow).toBeGreaterThan(70);
    expect(thresholds.extendedAbove).toBeLessThanOrEqual(165);
  });
  it('prefers the widest hysteresis gap among equally good thresholds', () => {
    const { thresholds } = tune([deep]);
    expect(thresholds.extendedAbove - thresholds.flexedBelow).toBeGreaterThanOrEqual(100);
  });
});

describe('parseLabels', () => {
  it('parses rows and skips comments', () => {
    const csv =
      '# demo\nfile,exercise,reps,split,notes\na.mp4,curl,10,train,side view\nb.mp4,squat,8,test\n';
    expect(parseLabels(csv)).toEqual([
      { file: 'a.mp4', exercise: 'curl', reps: 10, split: 'train' },
      { file: 'b.mp4', exercise: 'squat', reps: 8, split: 'test' },
    ]);
  });
  it('rejects a bad row with its line number', () => {
    expect(() => parseLabels('file,exercise,reps,split\na.mp4,curl,ten,train')).toThrow(/line 2/);
  });
  it('rejects a wrong header', () => {
    expect(() => parseLabels('name,reps\na,1')).toThrow(/must start with/);
  });
});
