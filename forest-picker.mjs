// softm/hannun-map-web 0.4.61 @ 545fb80fd24ac54a7698a2135a8e769a04dae7b0 src/marker-picker.mjs
import {createMarkerPicker} from './marker-picker-d0ece59a72.mjs';

// One grid cell can include multiple ranks plus unranked neighbours.
export function createForestPicker(host,onSelect){
  let groups=new Map(), ranks=new Map()
  const picker=createMarkerPicker(host,{
    keyOf:node=>node.dataset.hnRank,
    choices:key=>groups.get(key)?.rows.map(row=>({
      id:row.forestId, name:row.name, detail:row.address||row.region,
      rank:ranks.get(row.forestId)??null
    })),
    select(id,key){
      const row=groups.get(key)?.rows.find(row=>row.forestId===id)
      if(row)onSelect(row)
    }
  })
  return {
    update(clusters){
      ranks=new Map(clusters.flatMap(g=>g.rankedIds.map((id,i)=>[id,g.ranks[i]])))
      groups=new Map(clusters.filter(g=>g.ranks.length).map(g=>[String(g.ranks[0]),g]))
    },
    open(group){return !!group.ranks.length && picker.open(String(group.ranks[0]))},
    close:picker.close
  }
}
