package org.larenlex.web;
import org.junit.jupiter.api.Test;
import org.larenlex.core.PreliminaryReview;
import org.larenlex.core.PublicServices;
import static org.junit.jupiter.api.Assertions.*;
class PublicTriageRegressionTest {
 @Test void all554ServicesRemainFreeAndNonpersistent() throws Exception {
  var catalog=new PublicServices(getClass().getClassLoader().getResourceAsStream("portal-public/services-v86-public.tsv"));
  for(var s:catalog.all()){
   var r=PreliminaryReview.assess(catalog,s.id(),"NL","NORMAL");
   assertEquals("HUMAN_REVIEW_REQUIRED",r.status());
   assertEquals(0,r.chargeCents());assertFalse(r.stored());assertFalse(r.submitted());assertFalse(r.paymentAllowed());
  }
  assertThrows(IllegalArgumentException.class,()->PreliminaryReview.assess(catalog,"P9/999","NL","NORMAL"));
  assertThrows(IllegalArgumentException.class,()->PreliminaryReview.assess(catalog,"P1/123","XX","NORMAL"));
  assertThrows(IllegalArgumentException.class,()->PreliminaryReview.assess(catalog,"P1/123","NL","INVALID"));
 }
}
