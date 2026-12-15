'use strict';
// Synthetic administration only. No Supabase admin API, provider credentials,
// portfolio repository, user metadata or production activation path.
const { UUID, fail } = require('../workspace/contract');
function createAdminPreview(members) {
  if (!Array.isArray(members)||members.length>100||members.some(row=>!UUID.test(row?.subject||'')||!['admin','member'].includes(row.role)||typeof row.label!=='string'||!/^[A-Za-z0-9 ._-]{1,60}$/.test(row.label))||new Set(members.map(row=>row.subject)).size!==members.length) throw new Error('Invalid preview membership');
  const roster = new Map(members.map(({subject,role,label})=>[subject,{role,label}]));
  const canRead = subject => roster.get(subject)?.role === 'admin';
  return Object.freeze({
    canRead,
    read(subject) {
      if (!canRead(subject)) throw fail('admin_forbidden',403);
      const users = [...roster.values()].map(({label,role})=>({label,role}));
      return {synthetic:true,users,counts:{members:users.length,admins:users.filter(row=>row.role==='admin').length},
        policy:{registration:'closed',broker:'approval_required',invitations:'unavailable'},usage:'unavailable'};
    },
  });
}
module.exports={createAdminPreview};
