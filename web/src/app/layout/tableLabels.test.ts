import { labelTables } from './tableLabels'

describe('labelTables', () => {
  it('copies each column header into the cells below it', () => {
    document.body.innerHTML =
      '<main><table class="table"><thead><tr><th>Esercizio</th><th> Kg </th></tr></thead><tbody><tr><td>Squat</td><td>80</td></tr></tbody></table></main>'
    labelTables(document.body)
    const cells = document.querySelectorAll('td')
    expect(cells[0].getAttribute('data-label')).toBe('Esercizio')
    expect(cells[1].getAttribute('data-label')).toBe('Kg')
  })

  it('leaves an empty label for a cell with no header and keeps labels already set', () => {
    document.body.innerHTML =
      '<main><table class="table"><thead><tr><th>A</th></tr></thead><tbody><tr><td data-label="Mio">x</td><td>y</td></tr></tbody></table></main>'
    labelTables(document.body)
    const cells = document.querySelectorAll('td')
    expect(cells[0].getAttribute('data-label')).toBe('Mio')
    expect(cells[1].getAttribute('data-label')).toBe('')
  })
})
