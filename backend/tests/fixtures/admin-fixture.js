'use strict';
const {createAdminPreview}=require('../../admin-preview/service');
function createAdminFixture() {
  return createAdminPreview([
    {subject:'11111111-1111-4111-8111-111111111111',label:'Alice demo',role:'admin'},
    {subject:'22222222-2222-4222-8222-222222222222',label:'Bob demo',role:'member'},
  ]);
}
module.exports={createAdminFixture};
