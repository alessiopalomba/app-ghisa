import { csrfHeaders } from './csrf'

describe('csrfHeaders', () => {
  it('sends the token of the cookie, decoded', () => {
    expect(csrfHeaders('a=1; XSRF-TOKEN=abc%3D%3D; b=2')).toEqual({ 'X-XSRF-TOKEN': 'abc==' })
  })

  it('sends nothing when there is no cookie yet', () => {
    expect(csrfHeaders('a=1; b=2')).toEqual({})
  })

  it('does not mistake another cookie that ends the same way', () => {
    expect(csrfHeaders('MY-XSRF-TOKEN=nope')).toEqual({})
  })
})
