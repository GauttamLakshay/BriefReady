import {it,expect} from 'vitest';
import {parseResponse,requestSchema} from '../../src/analysis/validation';
import request from '../../docs/plan/examples/request.json';
import response from '../../docs/plan/examples/response.json';
import rejected from '../../docs/plan/examples/rejections.json';
// Provided shared plan examples, not the team's private evaluation set.
const q=requestSchema.parse(request);
it('accepts the published positive example',()=>expect(parseResponse(response,q)).not.toBeNull());
for(const fixture of rejected)it(fixture.case,()=>expect(parseResponse(fixture.candidateResponse,q)).toBeNull());
