package org.larenlex.web;

import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.orderedlayout.*;
import com.vaadin.flow.component.grid.Grid;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.component.select.Select;
import com.vaadin.flow.router.*;
import com.vaadin.flow.server.auth.AnonymousAllowed;
import org.larenlex.core.PublicServices;
import java.util.*;

@Route("services") @AnonymousAllowed
public class PublicServiceListView extends VerticalLayout implements BeforeEnterObserver {
 private final PublicServices data;
 private final Grid<PublicServices.Service> grid=new Grid<>();
 private final TextField search=new TextField("Hizmet ara");
 private final Select<String> group=new Select<>();
 public PublicServiceListView(PublicServices data){
  this.data=data;setWidthFull();addClassName("shell");add(new Anchor("/","← LarenLex"),new H1("Hukuk hizmetleri"));
  search.setPlaceholder("Hizmet veya işlem adı");search.setClearButtonVisible(true);
  group.setLabel("Hizmet alanı");
  List<String> ids=new ArrayList<>(List.of("all"));
  ids.addAll(data.groups().keySet());
  group.setItems(ids);group.setItemLabelGenerator(id->"all".equals(id)?"Tüm hizmetler":data.groups().get(id).get(0).group());group.setValue("all");
  grid.addComponentColumn(s->new Anchor("/service/"+s.id().replace('/','-'),s.title()))
      .setHeader("Hizmet").setFlexGrow(3);
  grid.addColumn(PublicServices.Service::group).setHeader("Hizmet alanı").setFlexGrow(2);
  grid.addColumn(s->s.formCount()+" belge").setHeader("İlgili formlar").setFlexGrow(1);
  grid.setPageSize(25);grid.setWidthFull();
  search.addValueChangeListener(e->refresh());group.addValueChangeListener(e->refresh());
  add(new HorizontalLayout(search,group),grid);refresh();
 }
 @Override public void beforeEnter(BeforeEnterEvent event){
  var values=event.getLocation().getQueryParameters().getParameters().get("group");
  if(values!=null&&!values.isEmpty()&&data.groups().containsKey(values.get(0)))group.setValue(values.get(0));
 }
 private void refresh(){
  String current=group.getValue();String id="all".equals(current)?null:current;
  grid.setItems(data.search(search.getValue(),id,554));
 }
}
