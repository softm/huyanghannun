const rules=[
  ['안내도',s=>/배치도|안내도/.test(s)],
  ['주변 풍경',s=>/바라본|에서 본|진입로|주변|가는 길|앞 데크/.test(s)],
  ['객실 내부',s=>/내부|실내|침실|거실|주방/.test(s)&&/숲속의\s*집|숙소|객실|휴양관|숙박|\d+호|캐빈|연립동/.test(s)],
  ['실내',s=>/내부|실내/.test(s)],
  ['숙박시설',s=>/휴양관|숲속의\s*집|숙박|숙소|연립동|객실|산막|캐빈|트리하우스/.test(s)],
  ['야영장',s=>/캠핑|야영|카라반/.test(s)],
  ['주변 풍경',s=>/계곡|설경|전경|풍경|산책|숲길|폭포/.test(s)]
]
export const classifyForestPhoto=(label,category)=>category(label,rules,'일반 사진')

const roomRules=[
 ['욕실',s=>/욕실|화장실|샤워실/.test(s)],
 ['주방',s=>/주방|부엌|취사/.test(s)],
 ['침실',s=>/침실|침대/.test(s)],
 ['거실',s=>/거실/.test(s)],
 ['객실 외부',s=>/외부|외관|야외/.test(s)],
 ['객실 내부',s=>/내부|실내/.test(s)],
 ['대표 사진',s=>/대표/.test(s)]
]
export const classifyRoomPhoto=(label,category)=>category(label,roomRules,'미분류')
