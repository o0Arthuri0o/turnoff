import {describe,it,expect} from 'vitest'
import {LeverController,StateMachine,tuning} from '../mechanics'
describe('mechanical switch',()=>{
 it('keeps its angle on grab and handles a clockwise crossing of minus pi',()=>{
   const lever=new LeverController()
   lever.grab(-3.12);lever.move(-3.12);expect(lever.target).toBe(0)
   lever.move(3.12);expect(lever.target).toBeCloseTo(.043185,4)
 })
 it('returns after release and snaps permanently past the stop',()=>{
   const lever=new LeverController();lever.grab(1);lever.move(.5);lever.step(.2)
   lever.release();lever.step(1);expect(lever.angle).toBe(0)
   lever.grab(Math.PI/2)
   for(let degree=1;degree<=90;degree++)lever.move(Math.PI/2-degree*Math.PI/180)
   expect(lever.latched).toBe(false)
   for(let degree=91;degree<=180;degree++)lever.move(Math.PI/2-degree*Math.PI/180)
   lever.release();lever.step(1)
   expect(lever.angle).toBe(Math.PI)
   expect(lever.angle).toBe(tuning.limit);expect(lever.grab(0)).toBe(false)
 })
 it('enters and shuts down once',()=>{
   const flow=new StateMachine()
   expect(flow.go('shutdown')).toBe(false)
   for(const state of ['ready','immersed','grabbing','shutdown','offline'] as const) expect(flow.go(state)).toBe(true)
   expect(flow.go('shutdown')).toBe(false)
 })
})
