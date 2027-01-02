// Forest-wide capacity is distinct from capacity of an individual room.
export function cardFacts(forest,host){
  const metrics=Array.from(host.querySelectorAll('.hn-card-metrics .hn-metric'),node=>
    [node.querySelector('small')?.textContent,node.querySelector('b')?.textContent])
  const distance=metrics.find(([name])=>name==='거리')?.[1]
  return [forest.stayAvailable==='Y'?'숙박 가능':forest.stayAvailable==='N'?'숙박 불가':'숙박 정보 없음',
    '수용 인원 '+(forest.capacity?forest.capacity+'명':'정보 없음'),
    distance&&'거리 '+distance,...Array.from(host.querySelectorAll('.hn-row-tags i'),node=>node.textContent)]
}
