import { canSwipeFrom, swipeDirection } from './swipe'

describe('swipeDirection', () => {
  it('accepts a quick, mostly horizontal move and says which way', () => {
    expect(swipeDirection(-120, 10, 200)).toBe(1)
    expect(swipeDirection(120, -10, 200)).toBe(-1)
  })

  it('ignores short, slow or mostly vertical moves', () => {
    expect(swipeDirection(-40, 0, 100)).toBeNull()
    expect(swipeDirection(-150, 0, 900)).toBeNull()
    expect(swipeDirection(-100, 90, 200)).toBeNull()
  })
})

describe('canSwipeFrom', () => {
  it('does not start at the screen edges, where the browser has its own gesture', () => {
    expect(canSwipeFrom(document.body, 10, 390)).toBe(false)
    expect(canSwipeFrom(document.body, 380, 390)).toBe(false)
    expect(canSwipeFrom(document.body, 200, 390)).toBe(true)
  })

  it('does not start on a field, a chart or an area marked no-swipe', () => {
    document.body.innerHTML =
      '<input id="i"><div class="recharts-wrapper"><span id="c"></span></div><div data-no-swipe><b id="n"></b></div><p id="p"></p>'
    expect(canSwipeFrom(document.getElementById('i'), 200, 390)).toBe(false)
    expect(canSwipeFrom(document.getElementById('c'), 200, 390)).toBe(false)
    expect(canSwipeFrom(document.getElementById('n'), 200, 390)).toBe(false)
    expect(canSwipeFrom(document.getElementById('p'), 200, 390)).toBe(true)
  })
})
