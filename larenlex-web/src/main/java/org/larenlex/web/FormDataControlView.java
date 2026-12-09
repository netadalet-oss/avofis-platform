package org.larenlex.web;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.combobox.ComboBox;
import com.vaadin.flow.component.grid.Grid;
import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.TextArea;
import com.vaadin.flow.router.Route;
import jakarta.annotation.security.RolesAllowed;
import org.larenlex.core.FormDataControl;
import org.larenlex.core.PrivateInventory;
import java.io.IOException;
import java.util.*;

@Route("admin-form-data-control") @RolesAllowed("ADMIN")
public final class FormDataControlView extends VerticalLayout {
 private final ComboBox<String> service=new ComboBox<>("Hizmet");
 private final ComboBox<PrivateInventory.Document> form=new ComboBox<>("Form");
 private final ComboBox<PrivateInventory.Document> control=new ComboBox<>("Kontrol eki");
 private final VerticalLayout fields=new VerticalLayout(),controlPanel=new VerticalLayout();
 private final TextArea source=readOnly("Özgün form"),preview=readOnly("Hazırlanan taslak");
 private final Paragraph status=new Paragraph();
 private final Map<String,TextArea> values=new LinkedHashMap<>();
 private FormDataControl.Template template;
 private static TextArea readOnly(String label){var area=new TextArea(label);area.setReadOnly(true);area.setWidthFull();area.setMinHeight("250px");return area;}
 public FormDataControlView(CatalogService catalog){
  add(new Anchor("/catalog","← Kaynak envanteri"),new H1("Form, veri ve kontrol çalışma alanı"),new Paragraph("Yetkili teknik hazırlık. Yalnız sentetik veri kullanın. Alanlar özgün metinden çıkarılmış aday alanlardır; zorunluluk ve usul uzman tarafından belirlenir. Bu oturumda gerçek dosya kaydı, hukukî onay veya gönderim yapılmaz."));
  var optional=catalog.formDataControl();if(optional.isEmpty()){add(new Paragraph("Özel kaynak paketi bağlı değil."));return;}var engine=optional.get();
  var titles=new LinkedHashMap<String,String>();catalog.all("cards").forEach(m->titles.put(m.get("id"),m.get("title")));
  service.setItems(titles.keySet());service.setItemLabelGenerator(id->id+" — "+titles.get(id));service.setWidthFull();
  form.setItemLabelGenerator(d->d.path().substring(d.path().lastIndexOf('/')+1)+(d.status().equals("UNRESOLVED")?" — özgün dosya eksik":""));form.setWidthFull();
  control.setItemLabelGenerator(d->d.path().substring(d.path().lastIndexOf('/')+1));control.setWidthFull();
  service.addValueChangeListener(e->{form.clear();control.clear();fields.removeAll();controlPanel.removeAll();values.clear();template=null;source.clear();preview.clear();status.setText("");if(e.getValue()==null){form.setItems(List.of());control.setItems(List.of());}else{form.setItems(engine.documents(e.getValue(),"form"));control.setItems(engine.documents(e.getValue(),"annex"));}});
  form.addValueChangeListener(e->{fields.removeAll();values.clear();template=null;source.clear();preview.clear();status.setText("");if(e.getValue()==null)return;try{var d=e.getValue();template=engine.template(service.getValue(),d.path());source.setValue(template.text());for(var s:template.slots()){var a=new TextArea(s.id()+" · Satır "+s.line()+" · ["+s.sourceText()+"]");a.setWidthFull();a.setMaxLength(8000);values.put(s.id(),a);fields.add(a);}status.setText(template.slots().size()+" kaynak alanı; zorunluluk doğrulaması açık.");}catch(IOException ex){status.setText("Özgün form doğrulanamadı veya karantinada.");}});
  control.addValueChangeListener(e->{controlPanel.removeAll();if(e.getValue()==null)return;try{var c=engine.control(service.getValue(),e.getValue().path());if(c.rows().isEmpty()){var raw=readOnly("Özgün kontrol metni");raw.setValue(c.text());controlPanel.add(raw);}else{var grid=new Grid<List<String>>();var h=c.rows().getFirst();for(int i=0;i<h.size();i++){final int index=i;grid.addColumn(row->row.get(index)).setHeader(h.get(i)).setAutoWidth(true).setResizable(true);}grid.setItems(c.rows().subList(1,c.rows().size()));grid.setWidthFull();controlPanel.add(new Paragraph((c.rows().size()-1)+" özgün veri satırı. Hukukî kontrol sonucu onaylanmamıştır."),grid);}}catch(IOException ex){controlPanel.add(new Paragraph("Kontrol kaynağı doğrulanamadı."));}});
  var prepare=new Button("Taslağı hazırla",e->{if(template==null)return;try{var filled=new HashMap<String,String>();values.forEach((k,v)->filled.put(k,v.getValue()));var result=engine.draft(service.getValue(),template.source().path(),template.source().sha256(),filled);preview.setValue(result.text());status.setText(result.filled()+"/"+result.total()+" alan dolduruldu. Bu belge yalnız taslaktır; resmî gönderim yapılmadı.");}catch(IOException ex){preview.clear();status.setText("Alan veya kaynak doğrulaması başarısız.");}});
  var reset=new Button("Taslağı temizle",e->{values.values().forEach(TextArea::clear);preview.clear();status.setText("Oturum taslağı temizlendi.");});
  add(service,form,source,fields,prepare,reset,status,preview,new H2("İlgili delil, mevzuat ve kontrol ekleri"),control,controlPanel);
 }
}
