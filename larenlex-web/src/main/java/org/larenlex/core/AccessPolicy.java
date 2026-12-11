package org.larenlex.core;
import java.util.*;
/** Domain-only identity claims. Construct from a trusted verified identity adapter, never request JSON. */
public final class AccessPolicy {
 private AccessPolicy(){}
 public enum Role { APPLICANT, MANAGER, PROFESSIONAL, LEGAL_REVIEWER, FINANCE, ADMIN }
 public record Principal(String subject,Set<Role> roles,Set<String> tenantIds,Set<String> assignedCaseIds){
  public Principal { roles=roles==null?Set.of():Set.copyOf(roles);tenantIds=tenantIds==null?Set.of():Set.copyOf(tenantIds);assignedCaseIds=assignedCaseIds==null?Set.of():Set.copyOf(assignedCaseIds); }
 }
 public static boolean isAuthenticated(Principal p){return p!=null&&p.subject()!=null&&!p.subject().isBlank()&&!p.roles().isEmpty();}
}
