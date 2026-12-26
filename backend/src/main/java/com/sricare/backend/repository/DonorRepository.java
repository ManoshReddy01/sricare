package com.sricare.backend.repository;

import com.sricare.backend.model.Donor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface DonorRepository extends JpaRepository<Donor, Long> {

    @Query("select coalesce(sum(d.donationCount), 0) from Donor d")
    Long totalDonations();

    List<Donor> findByBloodGroup(String bloodGroup);
}
