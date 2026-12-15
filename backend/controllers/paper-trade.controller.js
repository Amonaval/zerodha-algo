// Opportunity quick trade uses the same isolated virtual cash ledger as the journal.
const fs=require('fs');
const path=require('path');
const {PROFILES_DIR}=require('../utils/profile-paths');
const service=require('../services/paper-portfolio.service');
const {vixBand}=require('../utils/vix-band');
const vix=require('../services/vix.service');
exports.quickTrade=async(req,res)=>{
  const profile=req.profile||req.body?.profile||'amol';
  if(typeof profile!=='string'||!/^[a-z0-9_-]{1,30}$/i.test(profile)||!fs.existsSync(path.join(PROFILES_DIR,profile,'config.json')))return res.status(404).json({success:false,message:'Profile not found'});
  const b=req.body||{};
  try {
    const measured=vix.lastUpdate? vix.getCurrentVIX():null;
    const intelligence={vixAtEntry:Number.isFinite(measured)?measured:null,marketRegime:vixBand(measured),opportunityScore:b.opportunityScore??null,scoreFactors:b.scoreFactors??null,matchedStrategy:b.matchedStrategy??null,signals:b.signals||[],sector:b.sector??null,evidenceSnapshot:b.evidenceSnapshot??null,sourceFlow:'opportunity'};
    const trade=await service.open(profile,{symbol:b.symbol,qty:b.quantity,price:b.entryPrice,stopLoss:b.stopLoss,target:b.target,strategyName:b.matchedStrategy||'Intelligence Quick Trade'},intelligence);
    return res.status(201).json({success:true,data:{tradeId:trade._id,symbol:trade.tradingSymbol,quantity:trade.quantity,entryPrice:trade.entryPrice,stopLoss:trade.stopLoss,target:trade.target,status:trade.status,intelligence,message:'Virtual trade opened'}});
  } catch(err){return res.status(err.status||500).json({success:false,message:err.status?err.message:'Could not save paper trade'});}
};
