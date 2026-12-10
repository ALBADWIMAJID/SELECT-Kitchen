// Kitchen wording for the reviewed differences in the Phase 02 conflict register.
// Keep both observations at the point of use. These are comparison notes, never timer inputs.
const bake =
  'Время выпечки не согласовано: в памятке 2,5–3 мин, в технологической карте 4,5–5 мин при 300–350 °C.'
const rim =
  'Формовка различается: в памятке формируют борты, в технологической карте края оставляют без бортов и смазывают маслом.'
const grill =
  'Время на гриле не согласовано: в памятке 15 секунд с каждой стороны, в технологической карте 30–45 секунд с двух сторон при 200 °C.'
const jalapeno =
  'Для нарезанного перца при +2…+6 °C указаны три срока: 12 ч в памятке, 36 ч в таблице хранения и не более 72 ч в технологической карте. Единый срок не подтверждён.'
const rice =
  'Для заправленного риса указаны 12 ч, но режимы различаются: выключенная рисоварка или закрытый бокс в памятке, подогрев в таблице с обозначением +15…+25 °C. Режим не подтверждён.'
const trout =
  'Инструкция по разморозке относится к лососю и угрю. Её применение к форели не подтверждено.'

export function stepCaution(id: string, index: number) {
  switch (id) {
    case 'pz-mexican':
      return index === 0 ? rim : index === 6 ? bake : undefined
    case 'technical-card:mexican-whole':
    case 'technical-card:mexican-slice':
      return index === 2 ? rim : index === 13 ? bake : undefined
    case 'sw-spicy':
    case 'sw-cheese':
    case 'technical-card:shawarma-cheese':
    case 'technical-card:shawarma-spicy':
      return index === 6 ? grill : undefined
    case 'sh-jalapeno':
      return index === 3
        ? 'Срок нарезанного перца не согласован: в документах указаны 12, 36 и 72 часа.'
        : undefined
    case 'rp-rice':
      return index === 8
        ? 'В таблице хранения указан подогрев. Режим выдержки заправленного риса не согласован.'
        : undefined
    case 'df-fish':
      return index === 0 ? trout : undefined
  }
}
export function storageCaution(id: string) {
  if (id === 'sh-jalapeno') return jalapeno
  if (id === 'rp-rice') return rice
}
export function ingredientCaution(id: string, name: string) {
  if (
    [
      'sw-spicy',
      'sw-cheese',
      'technical-card:shawarma-cheese',
      'technical-card:shawarma-spicy',
    ].includes(id) &&
    /капуст/iu.test(name)
  )
    return 'В составе указана белокочанная капуста, в описании технологической карты — краснокочанная. Вид не согласован.'
  if (id.startsWith('k-') && name.includes('110 г'))
    return 'Здесь нужна порция 110 г. В рецепте замеса описаны шарики по 600 г.'
  if (id === 'k-burger' && name.startsWith('Огурцы'))
    return 'Для К-пиццы указана нарезка 0,2–0,3 см. В заготовке для бургера — кольца 0,5 см.'
  if (id === 'sand-tuna' && name.startsWith('Соус'))
    return 'Рецептура соуса для сэндвича не указана. Соус для запекания роллов содержит икру и сыры.'
  if (id === 'on-trout' && name.startsWith('Замес'))
    return 'Состав начинки спайси не указан. В заготовке запечённой форели другая рецептура.'
  if (id === 'rl-mini-trout' && /форел/iu.test(name)) return trout
  if (['pz-meat', 'k-grill'].includes(id) && /бекон/iu.test(name))
    return 'В рецепте пиццы указан бекон слайсами. Заготовка жареного бекона описана для бургеров.'
  if (id.startsWith('technical-card:mexican') && /халапеньо|барбекю/iu.test(name))
    return 'В карте масса после приготовления и процент потерь расходятся. Количество здесь указано нетто.'
}
export function yieldCaution(id: string, conflicts: readonly string[]) {
  if (conflicts.includes('CF-09'))
    return 'Сумма масс компонентов отличается от выхода сета. Включение приправ в выход не уточнено.'
  if (id === 'rl-mini-cuc' || id === 'rl-mini-trout')
    return 'При выходе 110 г два ингредиента весят вместе 120 г до добавления нори. В рецепте предусмотрена обрезка краёв.'
}
