import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
test('mock checkout: search, passengers, duplicate seat, review, payment, ticket',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'tripverse-test-'));
 try{
 const src=readFileSync(new URL('../server/flight-mock.ts',import.meta.url),'utf8');
 writeFileSync(join(dir,'mock.cjs'),ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText);
 copyFileSync(new URL('../server/tripverse-flight-api.json',import.meta.url),join(dir,'tripverse-flight-api.json'));
 const {handleFlightMock}=createRequire(import.meta.url)(join(dir,'mock.cjs'));
 async function call(path,body,expected=200,key){const res=await handleFlightMock(new Request('http://localhost/'+path,{method:body?'POST':'GET',headers:key?{'Idempotency-Key':key}:{},body:body?JSON.stringify(body):undefined}),path.split('?')[0],'test-user');assert.equal(res.status,expected);return (await res.json()).data}
 const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
 const {offers}=await call('flights/search',{origin:'BOM',destination:'DEL',departureDate:date,adults:2,cabin:'ECONOMY',tripType:'ONE_WAY'});
 assert.equal(offers.length,3);const o=offers[0],seg=o.segments[0].segmentId;
 const {sessionId}=await call('bookings/session',{offerId:o.offerId},201);
 const passengers=[1,2].map(i=>({passengerId:'p'+i,firstName:'Demo',lastName:'Guest',dateOfBirth:'1990-01-01'}));
 await call('bookings/passengers',{sessionId,passengers});
 const map=await call('flights/offers/'+o.offerId+'/seat-map?segmentId='+seg);
 const seat=map.seats.find(s=>s.status==='AVAILABLE');
 const selection={sessionId,segmentId:seg,seatNumber:seat.number,seatOfferId:seat.seatOfferId};
 await call('bookings/seat-selection',{...selection,passengerId:'p1'});
 await call('bookings/seat-selection',{...selection,passengerId:'p2'},409);
 const quote=await call('bookings/review',{sessionId});assert.equal(quote.price.fare,o.price.total);
 const pay=await call('payments/create-order',{sessionId,quoteId:quote.quoteId},201);
 await call('payments/mock-complete',{paymentId:pay.paymentId,outcome:'SUCCESS'});
 const booking=await call('bookings/confirm',{sessionId,paymentId:pay.paymentId},200,'test-key');
 const again=await call('bookings/confirm',{sessionId,paymentId:pay.paymentId},200,'test-key');
 assert.equal(booking.bookingId,again.bookingId);
 const ticket=await call('bookings/'+booking.bookingId+'/ticket');assert.equal(ticket.isMock,true);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
