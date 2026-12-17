import {SAMPLE_PROFILES,isSampleProfile,samplePortable} from './sampleProfiles';
import {validatePortable} from './browserWorkspace';
test('all sample workspaces conform to the existing portable contract and use reserved IDs',()=>{
 for(const profile of SAMPLE_PROFILES){
   expect(isSampleProfile(profile.id)).toBe(true);
   const initial=validatePortable(samplePortable(profile.id));
   expect(initial.holdings.length).toBeGreaterThan(0);
   const changed=samplePortable(profile.id);changed.holdings.pop();
   expect(samplePortable(profile.id).holdings).toHaveLength(initial.holdings.length);
 }
 expect(()=>samplePortable('11111111-1111-4111-8111-111111111111')).toThrow();
});
