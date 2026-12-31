import {expect, test} from 'bun:test';
import {discover} from '../src/discover';

test('unassigned HEOS remains selectable alongside the Denon receiver', () => {
  const heos = 'media_player.marantz', denon = 'media_player.marantz_2';
  const hass:any = {
    states: Object.fromEntries([heos,denon].map(entity_id=>[entity_id,{entity_id,state:'idle',attributes:{friendly_name:'Marantz'}}])),
    entities:{[heos]:{platform:'heos'},[denon]:{platform:'denonavr',area_id:'salon'}},
    areas:{salon:{area_id:'salon',name:'Salon'}},
  };
  expect(discover(hass).media).toEqual([
    {entity:heos,name:'HEOS · Marantz',room:''},
    {entity:denon,name:'Denon · Marantz',room:'salon'},
  ]);
  expect(discover(hass,[heos]).media?.map(m=>m.entity)).toEqual([denon]);
  hass.entities = {...hass.entities,[heos]:{platform:'heos',area_id:'salon'}};
  expect(discover(hass,['salon']).media).toBeUndefined();
});
