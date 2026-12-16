import {useState} from 'react';
import {Box,Button} from '@mui/material';
import {usePrivateScope} from '../../services/PrivateQueryProvider';

// Server-wide controls are separate from a user's own research and drafts.
// Mount only on explicit selection and only for a server-verified operator.
export default function ServerTools({children}){
  const {operator}=usePrivateScope();
  const [open,setOpen]=useState(false);
  if(!operator)return null;
  return <Box sx={{my:2}}>
    <Button aria-expanded={open} onClick={()=>setOpen(!open)}>Server tools</Button>
    {open&&children}
  </Box>;
}
