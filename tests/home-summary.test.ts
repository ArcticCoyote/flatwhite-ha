import {test,expect} from 'bun:test';
import {homeSummary} from '../src/home-summary';

function fixture() {
  const h:any = {states:{}, entities:{}, areas:{a:{name:'Séjour'},b:{floor_id:'first'}}, floors:{first:{level:1}}};
  for (const [id,room,state] of [['one','a','20'],['two','a','21'],['three','b','19']]) {
    h.entities['sensor.'+id]={area_id:room};
    h.states['sensor.'+id]={state,attributes:{device_class:'temperature',unit_of_measurement:'°C'}};
  }
  return h;
}

test('living and upstairs averages with live occupancy',()=>{
  const h=fixture();
  h.states['zone.home']={state:'1'};
  expect(homeSummary(h)).toBe('La température moyenne dans le séjour est de 20,5°, et 19° à l’étage. La maison est occupée actuellement.');
  h.states['zone.home'].state='0';
  h.states['person.test']={state:'not_home'};
  expect(homeSummary(h)).toContain('La maison est vide actuellement.');
  h.states['person.test'].state='unavailable';
  expect(homeSummary(h)).not.toContain('vide');
});
test('explicit sensors skip invalid readings and use occupancy override',()=>{
  const h=fixture();
  h.states['sensor.one'].state='unknown';
  h.states['binary_sensor.house']={state:'off'};
  expect(homeSummary(h,{living:['sensor.one','sensor.three'],upstairs:[],occupancy:'binary_sensor.house'}))
    .toBe('La température moyenne dans le séjour est de 19°. La maison est vide actuellement.');
});
