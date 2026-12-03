// Engine 22 FE hotfix follow-up (Sentinel #566): when the backend says OWNER_ANCHOR_REJECTED, the W5 card shows
// "OWNER ANCHOR REJECTED — <reason>" and no inner-retrace levels; otherwise the card is unchanged. Synthetic fixtures only.
import {cardMarkup} from "./Engine22SubmicroScenariosA15.test";
import {submicroW5} from "./Engine22SubmicroW5UpFE.test";

const REJ={innerWave:null,status:"OWNER_ANCHOR_REJECTED",levels:[],
  label:"SUBMICRO W5 inner retrace not published: owner inner anchor rejected (OWNER_INNER1_NOT_ABOVE_AND_AFTER_W4_LOW); no AUTO count replaces it",
  ownerAnchorRejected:[{anchorId:"submicro-w5-inner1-high",reason:"OWNER_INNER1_NOT_ABOVE_AND_AFTER_W4_LOW"}]};

test("rejected owner inner anchor: visible line with the reason, no retrace box",()=>{
  const v=cardMarkup(submicroW5({innerRetrace:REJ}),7400);
  expect(v).toContain("OWNER ANCHOR REJECTED — OWNER_INNER1_NOT_ABOVE_AND_AFTER_W4_LOW");
  expect(v).not.toContain("RETRACE OF INNER");
  const two=cardMarkup(submicroW5({innerRetrace:{...REJ,ownerAnchorRejected:[{reason:"A:submicro.w5.inner1.high"},{reason:"B:submicro.w5.inner2.low"}]}}),7400);
  expect(two).toContain("OWNER ANCHOR REJECTED — A:submicro.w5.inner1.high; B:submicro.w5.inner2.low");
});

test("not rejected or absent: no rejection line; absent innerRetrace stays byte-identical",()=>{
  const ok=cardMarkup(submicroW5({innerRetrace:{innerWave:2,status:"INNER2_RETRACE_WATCH",pivotSource:"OWNER",levels:[{key:"r0236",ratio:.236,price:7405,status:"WATCH"}],
    measuredLeg:{from:{price:7318},to:{price:7432}},zone:{from:7361.5,to:7388.5},hardLimit:{price:7315.5}}}),7420);
  expect(ok).not.toContain("OWNER ANCHOR REJECTED");
  expect(ok).toContain("INNER 2 RETRACE OF INNER 1 7318.00 → 7432.00 (OWNER)");
  expect(cardMarkup(submicroW5(),7420)).not.toContain("OWNER ANCHOR REJECTED");
});
