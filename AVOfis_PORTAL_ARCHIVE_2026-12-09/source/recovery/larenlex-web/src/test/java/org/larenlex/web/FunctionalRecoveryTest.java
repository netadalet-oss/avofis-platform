package org.larenlex.web;
import org.junit.jupiter.api.Test;
import org.larenlex.core.ScopeGate;
import org.larenlex.core.PublicServices;
import static org.junit.jupiter.api.Assertions.*;
class FunctionalRecoveryTest {
 @Test void catalogAndNavigation() throws Exception {
  var catalog=new CatalogService("data",new V86ServiceCatalog("data"));
  assertEquals(25,catalog.all("modules").size());
  assertEquals(554,catalog.all("cards").size());
  assertEquals(1,catalog.find("cards","P1/123").stream().filter(s->s.get("id").equals("P1/123")).count());
  assertFalse(catalog.available("forms"));
  assertFalse(catalog.available("controls"));
  assertTrue(catalog.all("forms").isEmpty());
  assertEquals(100,ScreenBlueprint.sectionCount());
  assertEquals(25,GoldExperiencePreviewView.visibleDesignModules("admin").size());
  assertTrue(GoldExperiencePreviewView.visibleDesignModules("unknown").isEmpty());
 }
 @Test void restrictedTriageRemainsClosed(){
  var d=ScopeGate.assess(new ScopeGate.Request("NL","Ruhsatlı temsil",true,true,true,false));
  assertEquals(ScopeGate.Result.REJECTED_NO_CHARGE,d.result());
  assertEquals(0,d.chargeCents());
  assertFalse(d.contractAllowed());assertFalse(d.paymentAllowed());
 }
 @Test void invalidPaginationReturns400() throws Exception {
  var source=new PublicServices(getClass().getClassLoader().getResourceAsStream("portal-public/services-v86-public.tsv"));
  var controller=new PublicServiceApiController(source);
  assertEquals(400,controller.list("","",0,900).getStatusCode().value());
  assertEquals(200,controller.list("","",0,24).getStatusCode().value());
  assertEquals(554,controller.list("","",0,24).getBody().total());
 }
}
