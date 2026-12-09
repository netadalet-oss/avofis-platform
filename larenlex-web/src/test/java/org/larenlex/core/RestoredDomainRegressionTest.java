package org.larenlex.core;
import org.junit.jupiter.api.Test;
import org.larenlex.domain.*;
import static org.junit.jupiter.api.Assertions.*;
import java.util.*;
class RestoredDomainRegressionTest {
 @Test void existingCaseEngineContract()throws Exception{CaseEngineSelfTest.main(new String[]{"data"});}
 @Test void existingWorkspaceContract()throws Exception{CaseWorkspaceSelfTest.main(new String[]{"data"});}
 @Test void existingPublicationContract(){PublicationSelfTest.main(new String[0]);}
 @Test void noAnonymousPrincipal(){assertFalse(AccessPolicy.isAuthenticated(null));assertFalse(AccessPolicy.isAuthenticated(new AccessPolicy.Principal("",Set.of(AccessPolicy.Role.ADMIN),Set.of(),Set.of())));assertFalse(AccessPolicy.isAuthenticated(new AccessPolicy.Principal("x",Set.of(),Set.of(),Set.of())));}
}
