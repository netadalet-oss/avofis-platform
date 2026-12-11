package org.larenlex.web;

import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.combobox.ComboBox;
import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.select.Select;
import com.vaadin.flow.router.*;
import com.vaadin.flow.server.auth.AnonymousAllowed;
import org.larenlex.core.PublicServices;
import org.larenlex.core.PreliminaryReview;
import java.util.List;

@Route("triage") @AnonymousAllowed
public final class PublicTriageView extends VerticalLayout implements BeforeEnterObserver {
 private final PublicServices catalog;
 private final ComboBox<PublicServices.Service> service=new ComboBox<>("Hizmet");
 private final Select<String> country=new Select<>();
 private final Select<String> priority=new Select<>();
 private final Paragraph outcome=new Paragraph();
 public PublicTriageView(PublicServices catalog){
  this.catalog=catalog;addClassName("shell");setWidthFull();
  add(new Anchor("/services","← Hizmetler"),new H1("Ücretsiz ön inceleme"),
    new Paragraph("Kişisel bilgi girmeyin. Bu kontrol başvuru kaydı, ödeme veya hukukî onay oluşturmaz."));
  service.setItems(catalog.all());service.setItemLabelGenerator(s->s.id()+" · "+s.title());
  service.setWidthFull();service.setRequiredIndicatorVisible(true);
  country.setLabel("İlgili ülke");country.setItems("NL","TR","DE","BE","MIX");
  country.setItemLabelGenerator(c->switch(c){case "NL"->"Hollanda";case "TR"->"Türkiye";case "DE"->"Almanya";case "BE"->"Belçika";default->"Birden fazla ülke";});
  priority.setLabel("Öncelik");priority.setItems("NORMAL","URGENT");priority.setValue("NORMAL");
  priority.setItemLabelGenerator(p->"URGENT".equals(p)?"Yakın süre riski":"Normal");
  outcome.getElement().setAttribute("role","status");outcome.getElement().setAttribute("aria-live","polite");
  service.addValueChangeListener(e->outcome.setText(""));
  country.addValueChangeListener(e->outcome.setText(""));
  priority.addValueChangeListener(e->outcome.setText(""));
  add(service,country,priority,new Button("Ön incelemeyi yap",e->evaluate()),outcome);
 }
 @Override public void beforeEnter(BeforeEnterEvent e){
  List<String> ids=e.getLocation().getQueryParameters().getParameters().get("service");
  if(ids!=null&&!ids.isEmpty())catalog.find(ids.get(0).replaceFirst("-","/")).ifPresent(service::setValue);
 }
 private void evaluate(){
  if(service.getValue()==null||country.getValue()==null||priority.getValue()==null){
   outcome.setText("Hizmet, ülke ve öncelik seçiniz.");return;
  }
  var result=PreliminaryReview.assess(catalog,service.getValue().id(),country.getValue(),priority.getValue());
  outcome.setText("İnsan incelemesi gerekli · "+result.serviceId()+" · Ücret 0 € · Başvuru kaydedilmedi veya gönderilmedi."
    +("URGENT".equals(result.priority())?" Süre riski için yetkili hukuk uzmanına gecikmeden başvurun.":""));
 }
}
