package com.sricare.backend.repository;

import com.sricare.backend.model.BloodBank;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BloodBankRepository extends JpaRepository<BloodBank, Long> {
    List<BloodBank> findAll();
}
