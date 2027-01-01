import {afterEach,describe,expect,it,vi} from 'vitest';
import {analyse} from '../../src/analysis/remote';
const req={version:1 as const,requestId:'example_1',revision:1,consent:true as const,clauses:[{id:'S1',headingId:null,text:'Build a website.'}]};
const response={version:1,requestId:req.requestId,revision:1,suggestions:[{key:'website',label:'Build website',status:'Confirmed',role:'task',sourceIds:['S1'],flags:[],question:null}]};
afterEach(()=>vi.unstubAllGlobals());
describe('browser adapter',()=>{
 it('sends exactly one approved request to same origin',async()=>{const fetcher=vi.fn(async (_url:unknown,_options:RequestInit)=>Response.json(response));vi.stubGlobal('fetch',fetcher);expect(await analyse(req,new AbortController().signal)).toEqual({ok:true,data:response});expect(fetcher).toHaveBeenCalledTimes(1);expect(fetcher.mock.calls[0][0]).toBe('/api/review');expect(JSON.parse(fetcher.mock.calls[0][1].body as string)).toEqual(req);});
 it('rejects stale responses',async()=>{vi.stubGlobal('fetch',vi.fn(async()=>Response.json({...response,revision:2})));expect(await analyse(req,new AbortController().signal)).toEqual({ok:false,code:'INVALID_MODEL'});});
 it('handles network failure and cancellation',async()=>{vi.stubGlobal('fetch',vi.fn(async()=>{throw Error('offline');}));expect(await analyse(req,new AbortController().signal)).toEqual({ok:false,code:'NETWORK'});const c=new AbortController();c.abort();expect(await analyse(req,c.signal)).toEqual({ok:false,code:'CANCELLED'});});
});
