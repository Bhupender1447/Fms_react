export function minimumRate(cost, miles, margin) {
  if([cost,miles,margin].some(value=>value===''||value===null||value===undefined))return null;
  const values=[cost,miles,margin].map(Number);
  if(values.some((value,index)=>!Number.isFinite(value)||((index<2&&value<=0))||(index===2&&((value<0||value>=100)))))return null;
  const [tripCost, loadedMiles, targetMargin]=values;
  const revenue=tripCost/(1-targetMargin/100);
  return {revenue,rate:revenue/loadedMiles,profit:revenue-tripCost};
}
export function fuelSurcharge(currentPrice,baselinePrice,mpg,miles,credit=false) {
  if([currentPrice,baselinePrice,mpg,miles].some(value=>value===''||value===null||value===undefined))return null;
  const values=[currentPrice,baselinePrice,mpg,miles].map(Number);
  if(values.some(value=>!Number.isFinite(value))||values[2]<=0||values[3]<0)return null;
  if(values[1]<=values[0]&&!credit)return {perMile:0,total:0};
  const perMile=(values[1]-values[0])/values[2];
  const signed=credit?-Math.abs(perMile):perMile;
  return {perMile:signed,total:signed*values[3]};
}
export function ownershipComparison(own,lease,miles) {
  if([own,lease,miles].some(value=>value===''||value===null||value===undefined))return null;
  const values=[own,lease,miles].map(Number);
  if(values.some(value=>!Number.isFinite(value))||values[2]<=0)return null;
  return {ownPerMile:values[0]/values[2],leasePerMile:values[1]/values[2],difference:values[0]-values[1]};
}
