package org.larenlex.web;
import com.vaadin.flow.component.*;
import com.vaadin.flow.component.grid.Grid;
import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.orderedlayout.*;
import com.vaadin.flow.component.select.Select;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.*;
import jakarta.annotation.security.RolesAllowed;
import java.util.*;
@Route("catalog") @RolesAllowed("ADMIN")
public class CatalogView extends VerticalLayout implements BeforeEnterObserver {
 private final CatalogService data;private final Grid<Map<String,String>> table=new Grid<>();
 private final Paragraph status=new Paragraph();
 private final Select<String> groups=new Select<>();private final TextField filter=new TextField("Arama");
 public CatalogView(CatalogService data){this.data=data;addClassName("shell");
  add(new Anchor("/","← Portal"),new Anchor("/admin-form-data-control","Form, veri ve kontrol çalışma alanı"),new H1("v86 kaynak envanteri"),new Paragraph("Yetkili iç envanter. Belge bütünlüğü hukukî onay anlamına gelmez; özel içerik kamuya açılmaz."));
  groups.setLabel("Kaynak türü");groups.setItems("cards","forms","controls","references","projects");groups.setValue("cards");
  table.addColumn(m->m.getOrDefault("id",m.getOrDefault("source_part",""))).setHeader("Kimlik").setAutoWidth(true);
  table.addColumn(m->m.getOrDefault("title",m.getOrDefault("name",""))).setHeader("Başlık / belge").setFlexGrow(3);
  table.addColumn(m->m.getOrDefault("sha256","?")).setHeader("SHA-256").setFlexGrow(2);
  table.addColumn(m->m.getOrDefault("status","UNVERIFIED")).setHeader("Durum");
  table.addColumn(m->m.getOrDefault("party","")).setHeader("Parti");
  groups.addValueChangeListener(e->refresh());filter.setClearButtonVisible(true);filter.addValueChangeListener(e->refresh());
  add(new HorizontalLayout(groups,filter),status,table);table.setWidthFull();refresh();
 }
 @Override public void beforeEnter(BeforeEnterEvent event){
  var q=event.getLocation().getQueryParameters().getParameters().get("group");
  if(q!=null&&!q.isEmpty()&&List.of("cards","forms","controls","references","projects").contains(q.get(0)))groups.setValue(q.get(0));
 }
 private void refresh(){
  String group=groups.getValue();
  var rows=data.find(group,filter.getValue());
  table.setItems(rows);
  status.setText(data.available(group)?rows.size()+" envanter kaydı; hukukî yayın onayı verilmemiştir.":"Bu envanter henüz bağlı değil; kayıt sayısı doğrulanmadı.");
 }
}
