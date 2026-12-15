// Promise queue whose failures never poison later operations.
class SerialQueue {
  constructor(){this.tails=new Map();}
  run(key,work){
    const prior=this.tails.get(key)||Promise.resolve();
    const result=prior.then(work);
    const tail=result.catch(()=>{});
    this.tails.set(key,tail);
    tail.then(()=>{if(this.tails.get(key)===tail)this.tails.delete(key);});
    return result;
  }
}
module.exports={SerialQueue};
