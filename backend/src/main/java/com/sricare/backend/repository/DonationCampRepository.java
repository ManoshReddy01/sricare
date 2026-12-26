package com.sricare.backend.repository;

import com.sricare.backend.model.DonationCamp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DonationCampRepository extends JpaRepository<DonationCamp, Long> {

    List<DonationCamp> findByStatus(String status);

    List<DonationCamp> findByStatusOrderByCampIdDesc(String status);

    List<DonationCamp> findByIsActiveTrueOrderByCampIdDesc();

    List<DonationCamp> findByStatusAndIsActiveTrueOrderByCampIdDesc(String status);

    List<DonationCamp> findByPostedBy(Long postedBy);

    @Query("SELECT c FROM DonationCamp c WHERE c.status = 'PENDING' OR c.status = 'APPROVED' ORDER BY c.campId DESC")
    List<DonationCamp> findVisibleOrderByCampIdDesc();

    @Query("SELECT c FROM DonationCamp c WHERE c.approvedBy = :adminId ORDER BY c.campId DESC")
    List<DonationCamp> findByApprovedByOrderByCampIdDesc(@Param("adminId") Long adminId);
}
