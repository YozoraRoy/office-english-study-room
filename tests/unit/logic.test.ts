import { describe, it, expect } from 'vitest';
// @ts-ignore classic script
import logic from '../../logic.js';
import { NAV_GROUPS } from '../../src/stores/app';
import { filterRoots } from '../../src/stores/progress';
const { PROGRESS_KEYS, gradeInterval, computeStreak, normalizeDictation, validateProgressPayload, applyProgressImport } = logic as any;
describe('pure logic', () => {
  it('progress keys frozen at 21', () => { expect(PROGRESS_KEYS).toHaveLength(21); expect(PROGRESS_KEYS).toContain('srs'); });
  it('gradeInterval', () => { expect(gradeInterval('again', {interval:9})).toBe(0); expect(gradeInterval('hard',{interval:9})).toBe(2); expect(gradeInterval('easy',{interval:10})).toBe(25); });
  it('computeStreak keeps chain when today not studied', () => {
    expect(computeStreak({'2027-01-01':{total:1},'2026-12-31':{total:2}}, '2027-01-02')).toBe(2); });
  it('normalizeDictation numbers', () => { expect(normalizeDictation('Twenty-five dollars')).toContain('25'); });
  it('validate payload', () => { expect(validateProgressPayload({app:'office-english-study-room',version:1,data:{}})).toBe(true);
    expect(validateProgressPayload({app:'office-english-study-room',version:2,data:{}})).toBe(false); });
  it('import rollback', () => { const m=new Map([['srs','old']]); let n=0;
    const st={getItem:(k:string)=>m.get(k)??null,removeItem:(k:string)=>{m.delete(k)},setItem:(k:string,v:string)=>{if(++n===1)throw new Error('q');m.set(k,v)}};
    expect(applyProgressImport(st,[['srs','new']])).toBe(false); expect(m.get('srs')).toBe('old'); });
});

describe('stage2 vue skeleton', () => {
  it('nav groups cover legacy views once', () => {
    const views = NAV_GROUPS.flatMap(g => g.items.map(i => i.view));
    expect(new Set(views).size).toBe(views.length);
    expect(views).toContain('guides'); expect(views).toContain('roots');
  });
  it('filterRoots keyword and core', () => {
    const roots = [['port','carry','portable, export',''],['dict','say','dictate','']];
    expect(filterRoots(roots,'port',false,()=>false)).toHaveLength(1);
    expect(filterRoots(roots,'',true,w=>w==='dictate')).toHaveLength(1);
  });
});
