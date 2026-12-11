package org.larenlex.core;

import java.util.Set;

/** Public, stateless intake. No self-certified authority, legal approval, or charge. */
public final class PreliminaryReview {
 private static final Set<String> COUNTRIES=Set.of("NL","TR","DE","BE","MIX");
 private static final Set<String> PRIORITIES=Set.of("NORMAL","URGENT");
 private PreliminaryReview(){}
 public record Result(String serviceId,String country,String priority,String status,int chargeCents,
                      boolean stored,boolean submitted,boolean paymentAllowed){}
 public static Result assess(PublicServices catalog,String serviceId,String country,String priority){
  if(catalog==null||serviceId==null||catalog.find(serviceId).isEmpty()
     ||country==null||!COUNTRIES.contains(country)||priority==null||!PRIORITIES.contains(priority))
   throw new IllegalArgumentException("Invalid preliminary review fields");
  return new Result(serviceId,country,priority,"HUMAN_REVIEW_REQUIRED",0,false,false,false);
 }
}
