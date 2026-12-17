import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sceneFor, windLean, shouldAnimate } from '../src/scene.ts'

test('Daylight and WMO weather codes select the correct effects', () => {
  assert.equal(sceneFor(0), 'sun')
  assert.equal(sceneFor(2), 'breeze')
  assert.equal(sceneFor(3), 'cloud')
  assert.equal(sceneFor(0, 0), 'night')
  assert.equal(sceneFor(2, 0), 'night')
  assert.equal(sceneFor(45), 'mist')
  for (const code of [51, 61, 67, 80, 82]) assert.equal(sceneFor(code, 0), 'rain')
  for (const code of [71, 77, 85, 86]) assert.equal(sceneFor(code), 'snow')
  for (const code of [95, 96, 99]) assert.equal(sceneFor(code), 'thunder')
  for (const code of [null, NaN, -1, 100]) assert.equal(sceneFor(code), 'quiet')
})
test('Wind changes the lean of precipitation without extreme angles', () => {
  assert.equal(windLean(20, 90), 13)
  assert.equal(windLean(20, 270), -13)
  assert.equal(windLean(99, 270), -24)
  assert.equal(windLean(0, 90), 0)
  assert.equal(windLean(null, 30), 0)
})
test('Decorative effects stop off screen and honor data and motion preferences', () => {
  assert.equal(shouldAnimate(true, false, false, true), true)
  assert.equal(shouldAnimate(false, false, false, true), false)
  assert.equal(shouldAnimate(true, true, false, true), false)
  assert.equal(shouldAnimate(true, false, true, true), false)
  assert.equal(shouldAnimate(true, false, false, false), false)
})
